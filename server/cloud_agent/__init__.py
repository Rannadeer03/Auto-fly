"""Pairs this Pi to a DronAI cloud organization — additive and off by default.

Nothing in here is imported (or needs to be installed) unless
``settings.CLOUD_AGENT_ENABLED`` is true; ``main.py`` only calls
:func:`start` behind that flag, mirroring how ``mission_watchdog`` is
started. ``requests`` is the only third-party dependency (already a normal
requirement, see requirements.txt) — talking to Supabase's Auth and
PostgREST REST APIs directly needs nothing heavier.

See docs/ARCHITECTURE.md §3 for the connectivity model this implements:
LAN-direct control stays exactly as it is today; this module only relays
non-realtime commands and mirrors throttled telemetry when the user isn't
on the drone's LAN.
"""
import logging
import threading

logger = logging.getLogger(__name__)

_threads: list[threading.Thread] = []


def start(stop_event: threading.Event) -> None:
    """Start the cloud agent's background threads. Call once, from lifespan."""
    from config import settings

    if not settings.CLOUD_AGENT_ENABLED:
        return

    if not (settings.CLOUD_SUPABASE_URL and settings.CLOUD_ORG_ID and settings.CLOUD_DRONE_ID):
        logger.warning(
            "CLOUD_AGENT_ENABLED=true but CLOUD_SUPABASE_URL/CLOUD_ORG_ID/CLOUD_DRONE_ID "
            "are not all set — cloud agent will not start."
        )
        return

    from .device_auth import DeviceAuth

    device_auth = DeviceAuth(
        supabase_url=settings.CLOUD_SUPABASE_URL,
        anon_key=settings.CLOUD_SUPABASE_ANON_KEY,
        email=settings.CLOUD_DEVICE_EMAIL,
        password=settings.CLOUD_DEVICE_PASSWORD,
        cache_path=settings.CLOUD_DEVICE_CREDENTIALS_PATH,
    )

    from .commands_consumer import run_commands_consumer
    from .telemetry_mirror import run_telemetry_mirror

    for target, name in (
        (run_commands_consumer, "cloud-agent-commands"),
        (run_telemetry_mirror, "cloud-agent-telemetry"),
    ):
        thread = threading.Thread(
            target=target, args=(stop_event, device_auth, settings), name=name, daemon=True
        )
        thread.start()
        _threads.append(thread)

    logger.info(
        "Cloud agent started (org=%s, drone=%s).", settings.CLOUD_ORG_ID, settings.CLOUD_DRONE_ID
    )
