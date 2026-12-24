import json
import logging
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger("leoaxis-supabase-admin")


def _get_config() -> tuple[str, str]:
    url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    return url, key


def _is_configured() -> bool:
    url, key = _get_config()
    return bool(url and key)


def _sanitize_filename(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "_", name.strip())
    return cleaned[:120] or "uploaded.pdf"


def upload_pdf_to_storage(filename: str, pdf_bytes: bytes, bucket: str = "pdf-imports") -> Optional[str]:
    """Upload raw PDF bytes into Supabase Storage bucket. Non-fatal on failure."""
    if not _is_configured() or not pdf_bytes:
        return None
    url, key = _get_config()
    date_prefix = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    ts_prefix = datetime.now(timezone.utc).strftime("%H%M%S")
    obj_path = f"{date_prefix}/{ts_prefix}_{_sanitize_filename(filename)}"
    encoded_path = urllib.parse.quote(obj_path, safe="/")
    req = urllib.request.Request(
        f"{url}/storage/v1/object/{bucket}/{encoded_path}",
        data=pdf_bytes,
        headers={
            "Authorization": f"Bearer {key}",
            "apikey": key,
            "Content-Type": "application/pdf",
            "x-upsert": "true",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            if 200 <= resp.status < 300:
                return f"{bucket}/{obj_path}"
    except Exception as exc:
        logger.warning("Supabase Storage upload failed: %s", exc)
    return None


def _find_auth_user_id_by_email(email: str) -> Optional[str]:
    url, key = _get_config()
    target = email.strip().lower()
    req = urllib.request.Request(
        f"{url}/auth/v1/admin/users?page=1&per_page=200",
        headers={"Authorization": f"Bearer {key}", "apikey": key},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            for u in data.get("users", []):
                if str(u.get("email", "")).strip().lower() == target:
                    return u.get("id")
    except Exception as exc:
        logger.warning("Supabase Auth user lookup failed: %s", exc)
    return None


def sync_auth_user(
    email: str,
    name: str,
    role: str = "employee",
    password: Optional[str] = None,
) -> Optional[str]:
    """Create or update a user inside Supabase Authentication. Non-fatal on failure."""
    if not _is_configured() or not email:
        return None
    url, key = _get_config()
    clean_email = email.strip().lower()
    existing_id = _find_auth_user_id_by_email(clean_email)

    if existing_id:
        payload: dict = {"user_metadata": {"name": name, "role": role}}
        if password:
            payload["password"] = password
        req = urllib.request.Request(
            f"{url}/auth/v1/admin/users/{existing_id}",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {key}",
                "apikey": key,
                "Content-Type": "application/json",
            },
            method="PUT",
        )
        try:
            with urllib.request.urlopen(req, timeout=20):
                return existing_id
        except Exception as exc:
            logger.warning("Supabase Auth user update failed: %s", exc)
            return existing_id

    create_payload = {
        "email": clean_email,
        "password": password or "ResetMe@123",
        "email_confirm": True,
        "user_metadata": {"name": name, "role": role},
    }
    req = urllib.request.Request(
        f"{url}/auth/v1/admin/users",
        data=json.dumps(create_payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {key}",
            "apikey": key,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data.get("id")
    except Exception as exc:
        logger.warning("Supabase Auth user create failed: %s", exc)
        return None


def delete_auth_user_by_email(email: str) -> None:
    """Delete a user from Supabase Authentication by email. Non-fatal on failure."""
    if not _is_configured() or not email:
        return
    url, key = _get_config()
    uid = _find_auth_user_id_by_email(email)
    if not uid:
        return
    req = urllib.request.Request(
        f"{url}/auth/v1/admin/users/{uid}",
        headers={"Authorization": f"Bearer {key}", "apikey": key},
        method="DELETE",
    )
    try:
        with urllib.request.urlopen(req, timeout=20):
            pass
    except Exception as exc:
        logger.warning("Supabase Auth user delete failed: %s", exc)
