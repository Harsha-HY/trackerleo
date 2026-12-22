import base64
from dataclasses import dataclass
import hashlib
import hmac
import json
import time
from typing import Literal, Optional

from .config import Settings
from .workspace_db import get_employee_by_id, verify_employee_login

TOKEN_TTL_SECONDS = 60 * 60 * 24  # 24 hours


@dataclass(frozen=True)
class AuthenticatedUser:
    email: str
    role: Literal["admin", "employee"]
    employee_id: Optional[str]
    name: str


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


def _issue_token(user: AuthenticatedUser, settings: Settings) -> tuple[str, int]:
    now = int(time.time())
    exp = now + TOKEN_TTL_SECONDS
    payload = {
        "sub": user.email,
        "role": user.role,
        "employee_id": user.employee_id,
        "name": user.name,
        "exp": exp,
    }
    payload_b64 = _b64_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(_signing_key(settings), payload_b64.encode("ascii"), hashlib.sha256).digest()
    return f"{payload_b64}.{_b64_encode(sig)}", exp


def authenticate_dashboard_user(
    email: str, password: str, settings: Settings
) -> tuple[AuthenticatedUser, str, int]:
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

    if email_ok and password_ok:
        admin_user = AuthenticatedUser(
            email=expected_email,
            role="admin",
            employee_id=None,
            name="LeoAxis Admin",
        )
        token, exp = _issue_token(admin_user, settings)
        return admin_user, token, exp

    # Check registered employee accounts
    emp, reason = verify_employee_login(provided_email, password)
    if reason == "deactivated":
        raise AuthServiceError(
            "Your employee account is currently paused. Contact the workspace administrator.",
            status_code=403,
        )
    if emp is not None:
        emp_user = AuthenticatedUser(
            email=emp["email"],
            role="employee",
            employee_id=emp["id"],
            name=emp["name"],
        )
        token, exp = _issue_token(emp_user, settings)
        return emp_user, token, exp

    raise AuthServiceError(
        "Invalid email or password. Access is restricted to authorized workspace credentials.",
        status_code=401,
    )


def verify_dashboard_token(
    token: Optional[str], settings: Settings
) -> Optional[AuthenticatedUser]:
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

        role = payload.get("role") or "admin"
        if role == "employee":
            emp_id = str(payload.get("employee_id") or "").strip()
            if not emp_id:
                return None
            emp = get_employee_by_id(emp_id)
            if not emp or not emp.get("isActive"):
                return None
            return AuthenticatedUser(
                email=emp["email"],
                role="employee",
                employee_id=emp["id"],
                name=emp["name"],
            )

        if not hmac.compare_digest(sub.encode("utf-8"), expected_email.encode("utf-8")):
            return None
        return AuthenticatedUser(
            email=expected_email,
            role="admin",
            employee_id=None,
            name="LeoAxis Admin",
        )
    except Exception:
        return None
