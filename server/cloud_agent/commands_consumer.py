"""Polls the drone_commands table (PostgREST) and executes pending commands
against this Pi's own local FastAPI API — never against MAVLink directly, so
this module carries zero flight-control logic of its own.

Polling (not Supabase Realtime) matches every other background loop in this
codebase (mission_watchdog, the Pixhawk link supervisor) and keeps this
module's lifecycle simple to reason about alongside a threading.Event-based
stop signal. The extra latency vs. a realtime subscription is irrelevant
here — this path is explicitly the "non-realtime" tier of the hybrid
connectivity model (see docs/ARCHITECTURE.md §3); anything latency-sensitive
is excluded via CLOUD_RELAY_ALLOWED_COMMAND_TYPES below.
"""
import logging
import threading

from .device_auth import DeviceAuth

logger = logging.getLogger(__name__)

# No-body POST endpoints on this Pi's own local API (server/api/commands.py).
_COMMAND_ENDPOINTS = {
    "arm": "/arm",
    "disarm": "/disarm",
    "start": "/start",
    "pause": "/pause",
    "resume": "/resume",
    "rtl": "/rtl",
    "land": "/land",
    "emergency_stop": "/emergency_stop",
}


def run_commands_consumer(stop_event: threading.Event, device_auth: DeviceAuth, settings) -> None:
    while not stop_event.is_set():
        try:
            _process_pending(device_auth, settings)
        except Exception:
            logger.exception("Cloud agent: error polling commands mailbox.")
        stop_event.wait(settings.CLOUD_COMMAND_POLL_RETRY_S)


def _rest_headers(device_auth: DeviceAuth, settings) -> dict:
    return {
        "apikey": settings.CLOUD_SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {device_auth.get_access_token()}",
        "Content-Type": "application/json",
    }


def _process_pending(device_auth: DeviceAuth, settings) -> None:
    import requests

    rest_url = f"{settings.CLOUD_SUPABASE_URL.rstrip('/')}/rest/v1/drone_commands"
    response = requests.get(
        rest_url,
        headers=_rest_headers(device_auth, settings),
        params={
            "drone_id": f"eq.{settings.CLOUD_DRONE_ID}",
            "status": "eq.pending",
            "order": "issued_at.asc",
            "limit": "5",
        },
        timeout=10,
    )
    response.raise_for_status()

    for command in response.json():
        _handle_command(device_auth, settings, rest_url, command)


def _patch_command(device_auth: DeviceAuth, settings, rest_url: str, command_id: str, body: dict) -> None:
    import requests

    requests.patch(
        rest_url,
        headers={**_rest_headers(device_auth, settings), "Prefer": "return=minimal"},
        params={"id": f"eq.{command_id}"},
        json=body,
        timeout=10,
    )

    # A relay-issued command failing is exactly the kind of thing the
    # operator might not be watching for (they're remote, that's why it went
    # through the relay in the first place) — worth a persisted notification,
    # not just the failed row itself sitting quietly in drone_commands.
    if body.get("status") == "failed":
        try:
            requests.post(
                f"{settings.CLOUD_SUPABASE_URL.rstrip('/')}/rest/v1/notifications",
                headers={**_rest_headers(device_auth, settings), "Prefer": "return=minimal"},
                json={
                    "organization_id": settings.CLOUD_ORG_ID,
                    "drone_id": settings.CLOUD_DRONE_ID,
                    "severity": "warning",
                    "message": f"Relayed command failed on {settings.CLOUD_DRONE_ID}: {body.get('result_message', '')}",
                    "read": False,
                },
                timeout=10,
            )
        except Exception:
            logger.exception("Cloud agent: could not write failed-command notification.")


def _handle_command(device_auth: DeviceAuth, settings, rest_url: str, command: dict) -> None:
    import requests

    command_id = command["id"]
    command_type = command.get("type")

    if command_type not in settings.CLOUD_RELAY_ALLOWED_COMMAND_TYPES:
        _patch_command(
            device_auth,
            settings,
            rest_url,
            command_id,
            {
                "status": "failed",
                "result_message": (
                    f"'{command_type}' cannot be executed via cloud relay — requires a "
                    "direct LAN connection to this drone."
                ),
            },
        )
        return

    endpoint = _COMMAND_ENDPOINTS.get(command_type)
    if endpoint is None:
        _patch_command(
            device_auth, settings, rest_url, command_id,
            {"status": "failed", "result_message": f"Unsupported command type '{command_type}'."},
        )
        return

    _patch_command(device_auth, settings, rest_url, command_id, {"status": "acked"})
    try:
        response = requests.post(f"http://127.0.0.1:{settings.PORT}{endpoint}", timeout=15)
        response.raise_for_status()
        body = response.json()
        _patch_command(
            device_auth,
            settings,
            rest_url,
            command_id,
            {
                "status": "done" if body.get("success", True) else "failed",
                "result_message": body.get("message", ""),
            },
        )
    except Exception as exc:
        _patch_command(device_auth, settings, rest_url, command_id, {"status": "failed", "result_message": str(exc)})
        logger.warning("Cloud agent: command '%s' failed: %s", command_type, exc)
