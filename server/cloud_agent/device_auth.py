"""This Pi's Supabase Auth identity, without holding the service-role key.

The Pi authenticates as a real (non-admin) Supabase Auth user — created once
by the register-drone Edge Function at registration time with an
app_metadata.drone_id claim — rather than the service-role key, which would
be far too much power to keep on a field device that could be physically
stolen. Row Level Security policies (see supabase/migrations/) authorize
this identity narrowly, by that claim (private.is_paired_device()).

Exchange flow (Supabase Auth / GoTrue REST API):
  1. First boot: CLOUD_DEVICE_EMAIL/CLOUD_DEVICE_PASSWORD (minted once,
     pasted into this Pi's .env) -> POST /auth/v1/token?grant_type=password
     -> {access_token, refresh_token}.
  2. Every boot after: cached refresh_token -> POST
     /auth/v1/token?grant_type=refresh_token -> new access_token,
     refresh_token pair (Supabase rotates the refresh token on each use).
  3. Only the cache file needs to survive a reboot; the password is only
     needed again if the cache is lost or the refresh token is revoked.
"""
import json
import logging
import threading
import time
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


class DeviceAuthError(RuntimeError):
    pass


class DeviceAuth:
    """Thread-safe holder of a refreshable Supabase access token for this device."""

    def __init__(self, supabase_url: str, anon_key: str, email: str, password: str, cache_path: Path):
        self._token_url = f"{supabase_url.rstrip('/')}/auth/v1/token"
        self._anon_key = anon_key
        self._email = email
        self._password = password
        self._cache_path = cache_path
        self._lock = threading.Lock()
        self._access_token: Optional[str] = None
        self._refresh_token: Optional[str] = None
        self._expires_at: float = 0.0

    def get_access_token(self) -> str:
        """Return a valid (non-expired) access token, refreshing/signing in as needed."""
        with self._lock:
            if self._access_token and time.monotonic() < self._expires_at - 60:
                return self._access_token

            refresh_token = self._refresh_token or self._load_cached_refresh_token()
            if refresh_token:
                self._refresh(refresh_token)
            elif self._email and self._password:
                self._sign_in_with_password()
            else:
                raise DeviceAuthError(
                    "No cached refresh token and no CLOUD_DEVICE_EMAIL/CLOUD_DEVICE_PASSWORD "
                    "configured — re-pair this drone from the cloud dashboard."
                )

            assert self._access_token is not None
            return self._access_token

    def _load_cached_refresh_token(self) -> Optional[str]:
        if not self._cache_path.is_file():
            return None
        try:
            data = json.loads(self._cache_path.read_text())
            return data.get("refresh_token")
        except (OSError, json.JSONDecodeError) as exc:
            logger.warning("Could not read cloud device credential cache: %s", exc)
            return None

    def _save_cached_refresh_token(self, refresh_token: str) -> None:
        self._cache_path.parent.mkdir(parents=True, exist_ok=True)
        self._cache_path.write_text(json.dumps({"refresh_token": refresh_token}))
        try:
            self._cache_path.chmod(0o600)
        except OSError:
            pass  # best-effort — not fatal on filesystems without POSIX permission bits

    def _apply_token_response(self, data: dict) -> None:
        self._access_token = data["access_token"]
        self._refresh_token = data["refresh_token"]
        self._expires_at = time.monotonic() + float(data["expires_in"])
        self._save_cached_refresh_token(self._refresh_token)

    def _sign_in_with_password(self) -> None:
        import requests

        response = requests.post(
            self._token_url,
            params={"grant_type": "password"},
            headers={"apikey": self._anon_key},
            json={"email": self._email, "password": self._password},
            timeout=10,
        )
        if not response.ok:
            raise DeviceAuthError(f"Password sign-in failed: {response.text}")
        self._apply_token_response(response.json())
        logger.info("Cloud agent: signed in with device password (first pairing).")

    def _refresh(self, refresh_token: str) -> None:
        import requests

        response = requests.post(
            self._token_url,
            params={"grant_type": "refresh_token"},
            headers={"apikey": self._anon_key},
            json={"refresh_token": refresh_token},
            timeout=10,
        )
        if not response.ok:
            raise DeviceAuthError(f"Refresh token exchange failed: {response.text}")
        self._apply_token_response(response.json())
