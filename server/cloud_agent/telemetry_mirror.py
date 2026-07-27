"""Periodically writes a throttled telemetry snapshot to this drone's row in
Postgres — a mirror for the cloud dashboard's fleet list, not a real-time
stream. Deliberately NOT per-MAVLink-tick: seeing Risk #2 in
docs/ARCHITECTURE.md, writing at telemetry rates (multiple Hz) would be a
real Postgres cost/load problem at fleet scale. Live, full-rate telemetry
stays on the existing GET /telemetry + LAN-direct path exactly as it is today.

Also raises a low-battery notification, edge-triggered on crossing below
CLOUD_LOW_BATTERY_NOTIFY_PERCENT (not re-fired every cycle while still low) —
the one notification source that genuinely belongs on the edge, since only
the Pi itself observes its own battery in real time. Stale/offline-drone
detection is deliberately NOT done here: an offline Pi can't write anything
about its own silence, so that has to be a cloud-side check (comparing
last_seen against now), not an edge-side one.
"""
import logging
import threading
from datetime import datetime, timezone

from .device_auth import DeviceAuth

logger = logging.getLogger(__name__)

# Per-process edge-trigger state — a Pi only ever runs one telemetry_mirror
# thread, so a module-level flag (not passed-in state) is sufficient here.
_battery_was_low = False


def run_telemetry_mirror(stop_event: threading.Event, device_auth: DeviceAuth, settings) -> None:
    while not stop_event.is_set():
        try:
            _mirror_once(device_auth, settings)
        except Exception:
            logger.exception("Cloud agent: error mirroring telemetry.")
        stop_event.wait(settings.CLOUD_TELEMETRY_MIRROR_INTERVAL_S)


def _mission_status(telemetry: dict) -> str:
    if not telemetry.get("connected"):
        return "idle"
    if telemetry.get("armed"):
        return "auto" if "AUTO" in (telemetry.get("flight_mode") or "") else "armed"
    if telemetry.get("mission_uploaded"):
        return "uploaded"
    return "idle"


def _rest_headers(device_auth: DeviceAuth, settings) -> dict:
    return {
        "apikey": settings.CLOUD_SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {device_auth.get_access_token()}",
        "Content-Type": "application/json",
    }


def _maybe_notify_low_battery(device_auth: DeviceAuth, settings, battery_percent) -> None:
    global _battery_was_low
    import requests

    is_low = battery_percent is not None and battery_percent <= settings.CLOUD_LOW_BATTERY_NOTIFY_PERCENT
    if is_low and not _battery_was_low:
        requests.post(
            f"{settings.CLOUD_SUPABASE_URL.rstrip('/')}/rest/v1/notifications",
            headers={**_rest_headers(device_auth, settings), "Prefer": "return=minimal"},
            json={
                "organization_id": settings.CLOUD_ORG_ID,
                "drone_id": settings.CLOUD_DRONE_ID,
                "severity": "warning",
                "message": f"Battery at {battery_percent}% on {settings.CLOUD_DRONE_ID}.",
                "read": False,
            },
            timeout=10,
        )
    _battery_was_low = is_low


def _mirror_once(device_auth: DeviceAuth, settings) -> None:
    import requests

    base = f"http://127.0.0.1:{settings.PORT}"
    telemetry = requests.get(f"{base}/telemetry", timeout=5).json()
    health = requests.get(f"{base}/health", timeout=5).json()

    raw_battery_percent = telemetry.get("battery", {}).get("remaining_percent", -1)
    battery_percent = raw_battery_percent if raw_battery_percent >= 0 else None

    requests.patch(
        f"{settings.CLOUD_SUPABASE_URL.rstrip('/')}/rest/v1/drones",
        headers={**_rest_headers(device_auth, settings), "Prefer": "return=minimal"},
        params={"id": f"eq.{settings.CLOUD_DRONE_ID}"},
        json={
            "last_seen": datetime.now(timezone.utc).isoformat(),
            "battery_percent": battery_percent,
            "gps_fix": telemetry.get("gps", {}).get("fix_type"),
            "signal_strength": telemetry.get("link_quality_percent"),
            # Not yet surfaced by GET /telemetry or /health — left null
            # rather than a fabricated value until a sensor/metric exists.
            "temperature_c": None,
            "storage_percent_used": None,
            "camera_healthy": health.get("camera_healthy"),
            "mission_status": _mission_status(telemetry),
        },
        timeout=10,
    )

    _maybe_notify_low_battery(device_auth, settings, battery_percent)
