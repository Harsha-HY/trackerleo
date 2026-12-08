import base64
import hashlib
import hmac
import json
import time
from typing import Optional

from .config import Settings

TOKEN_TTL_SECONDS = 60 * 60 * 24  # 24 hours


class AuthServiceError(Exception):
    def __init__(self, message: str, status_code: int = 401) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _signing_key(settings: Settings) -> bytes:
    if settings.dashboard_auth_secret:
        return settings.dashboard_auth_secret.encode("utf-8")
    seed = f"{settings.dashboard_auth_email}:{settings.dashboard_auth_password}".encode("utf-8")
    return hashlib.sha256(seed).digest()


def _b64_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64_decode(encoded: str) -> bytes:
    pad = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + pad)


def authenticate_dashboard_user(
    email: str, password: str, settings: Settings
) -> tuple[str, str, int]:
    expected_email = settings.dashboard_auth_email.strip().lower()
    expected_password = settings.dashboard_auth_password
    if not expected_email or not expected_password:
        raise AuthServiceError(
            "Dashboard authentication is not configured on the backend server.",
            status_code=503,
        )

    provided_email = email.strip().lower()
    email_ok = hmac.compare_digest(
        provided_email.encode("utf-8"), expected_email.encode("utf-8")
    )
    password_ok = hmac.compare_digest(
        password.encode("utf-8"), expected_password.encode("utf-8")
    )

    if not (email_ok and password_ok):
        raise AuthServiceError(
            "Invalid email or password. Access is restricted to authorized workspace credentials.",
            status_code=401,
        )

    now = int(time.time())
    exp = now + TOKEN_TTL_SECONDS
    payload = {"sub": expected_email, "exp": exp}
    payload_b64 = _b64_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(_signing_key(settings), payload_b64.encode("ascii"), hashlib.sha256).digest()
    token = f"{payload_b64}.{_b64_encode(sig)}"
    return expected_email, token, exp


def verify_dashboard_token(token: Optional[str], settings: Settings) -> Optional[str]:
    if not token or "." not in token:
        return None
    expected_email = settings.dashboard_auth_email.strip().lower()
    if not expected_email or not settings.dashboard_auth_password:
        return None

    try:
        payload_b64, sig_b64 = token.strip().split(".", 1)
        expected_sig = hmac.new(
            _signing_key(settings), payload_b64.encode("ascii"), hashlib.sha256
        ).digest()
        provided_sig = _b64_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None

        payload = json.loads(_b64_decode(payload_b64).decode("utf-8"))
        sub = str(payload.get("sub", "")).strip().lower()
        exp = int(payload.get("exp", 0))
        if exp < int(time.time()):
            return None
        if not hmac.compare_digest(sub.encode("utf-8"), expected_email.encode("utf-8")):
            return None
        return expected_email
    except Exception:
        return None
