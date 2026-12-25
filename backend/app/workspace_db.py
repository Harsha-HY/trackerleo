import hashlib
import hmac
import json
import os
import re
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

_DB_LOCK = threading.Lock()
_PBKDF2_ITERATIONS = 120_000
_IST = timezone(timedelta(hours=5, minutes=30))
_INITIALIZED = False

_TABLE_RE = re.compile(
    r"\b(employees|pdf_imports|businesses|outreach_activities|followups|activity_logs)\b"
)


def _resolve_database_url() -> str:
    return (
        os.environ.get("DATABASE_URL", "").strip()
        or os.environ.get("SUPABASE_DB_URL", "").strip()
    )


def _use_postgres() -> bool:
    url = _resolve_database_url()
    return url.startswith("postgresql://") or url.startswith("postgres://")


def _translate_pg_sql(sql: str) -> str:
    translated = _TABLE_RE.sub(lambda m: f"leoaxis_{m.group(1)}", sql)
    return translated.replace("?", "%s")


class _PgCompatConn:
    """Thin psycopg wrapper providing sqlite3-like execute() interface."""

    def __init__(self, raw_conn: Any) -> None:
        self._conn = raw_conn

    def execute(self, sql: str, params: Any = None) -> Any:
        cur = self._conn.cursor()
        pg_sql = _translate_pg_sql(sql)
        if params is None:
            cur.execute(pg_sql)
        else:
            cur.execute(pg_sql, params)
        return cur

    def executescript(self, script: str) -> None:
        for stmt in script.split(";"):
            cleaned = stmt.strip()
            if cleaned:
                self._conn.execute(cleaned)

    def commit(self) -> None:
        self._conn.commit()

    def rollback(self) -> None:
        self._conn.rollback()

    def close(self) -> None:
        self._conn.close()


def _format_ist_timestamp(iso_str: Optional[str] = None) -> str:
    """Format an ISO timestamp (or current time) into readable Indian Standard Time (IST)."""
    try:
        if iso_str:
            normalized = iso_str.replace("Z", "+00:00")
            dt = datetime.fromisoformat(normalized)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            ist_dt = dt.astimezone(_IST)
        else:
            ist_dt = datetime.now(_IST)
        return ist_dt.strftime("%d %b %Y, %I:%M %p IST")
    except Exception:
        return datetime.now(_IST).strftime("%d %b %Y, %I:%M %p IST")


class WorkspaceDbError(Exception):
    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _resolve_db_path() -> Path:
    base_dir = os.environ.get("DATA_DIR", "").strip()
    if not base_dir:
        base_dir = str(Path(__file__).resolve().parent.parent / "data")
    Path(base_dir).mkdir(parents=True, exist_ok=True)
    return Path(base_dir) / "leoaxis_workspace.db"


@contextmanager
def _get_conn():
    if _use_postgres():
        import psycopg
        from psycopg.rows import dict_row

        raw_conn = psycopg.connect(
            _resolve_database_url(),
            row_factory=dict_row,
            connect_timeout=15,
        )
        conn = _PgCompatConn(raw_conn)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
        return

    db_path = _resolve_db_path()
    conn = sqlite3.connect(str(db_path), timeout=30.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_column(conn: Any, table: str, column: str, definition: str) -> None:
    if _use_postgres():
        return
    existing_cols = {
        row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
    }
    if column not in existing_cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_workspace_db() -> None:
    """Create shared workspace tables idempotently in Supabase Postgres or SQLite."""
    global _INITIALIZED
    if _INITIALIZED and _use_postgres():
        return
    with _DB_LOCK:
        if _INITIALIZED and _use_postgres():
            return
        with _get_conn() as conn:
            if _use_postgres():
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS leoaxis_employees (
                        id TEXT PRIMARY KEY,
                        name TEXT NOT NULL,
                        email TEXT NOT NULL UNIQUE,
                        password_hash TEXT NOT NULL,
                        role_title TEXT NOT NULL DEFAULT 'Client Outreach Executive',
                        phone TEXT,
                        notes TEXT NOT NULL DEFAULT '',
                        is_active INTEGER NOT NULL DEFAULT 1,
                        created_at TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS leoaxis_pdf_imports (
                        id TEXT PRIMARY KEY,
                        filename TEXT NOT NULL,
                        file_size BIGINT NOT NULL DEFAULT 0,
                        file_storage_path TEXT,
                        total_pages INTEGER NOT NULL DEFAULT 0,
                        extracted_count INTEGER NOT NULL DEFAULT 0,
                        imported_count INTEGER NOT NULL DEFAULT 0,
                        duplicate_count INTEGER NOT NULL DEFAULT 0,
                        failed_count INTEGER NOT NULL DEFAULT 0,
                        import_status TEXT NOT NULL DEFAULT 'completed',
                        error_message TEXT,
                        extracted_records_json TEXT NOT NULL DEFAULT '[]',
                        model_used TEXT,
                        warnings_json TEXT NOT NULL DEFAULT '[]',
                        created_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS leoaxis_businesses (
                        id TEXT PRIMARY KEY,
                        place_id TEXT,
                        business_name TEXT NOT NULL,
                        contact_person TEXT,
                        category TEXT NOT NULL,
                        sector TEXT,
                        phone TEXT,
                        alternate_phone TEXT,
                        email TEXT,
                        location TEXT NOT NULL,
                        city TEXT,
                        state TEXT,
                        country TEXT,
                        address TEXT,
                        website TEXT,
                        website_status TEXT NOT NULL DEFAULT 'Unknown',
                        google_maps_url TEXT,
                        rating DOUBLE PRECISION,
                        review_count INTEGER,
                        search_source TEXT,
                        source_pdf_id TEXT REFERENCES leoaxis_pdf_imports(id) ON DELETE SET NULL,
                        source_pdf_name TEXT,
                        source_page INTEGER,
                        raw_extracted_text TEXT,
                        priority TEXT NOT NULL DEFAULT 'Unverified',
                        outreach_status TEXT NOT NULL DEFAULT 'Not Contacted',
                        date_added TEXT NOT NULL,
                        notes TEXT NOT NULL DEFAULT '',
                        unverified_reason TEXT,
                        assigned_employee_id TEXT REFERENCES leoaxis_employees(id) ON DELETE SET NULL,
                        assigned_employee_name TEXT,
                        created_at TEXT NOT NULL
                    );

                    CREATE INDEX IF NOT EXISTS idx_leoaxis_biz_place_id ON leoaxis_businesses(place_id);
                    CREATE INDEX IF NOT EXISTS idx_leoaxis_biz_pdf_id ON leoaxis_businesses(source_pdf_id);
                    CREATE INDEX IF NOT EXISTS idx_leoaxis_biz_emp_id ON leoaxis_businesses(assigned_employee_id);

                    CREATE TABLE IF NOT EXISTS leoaxis_outreach_activities (
                        id TEXT PRIMARY KEY,
                        lead_id TEXT NOT NULL REFERENCES leoaxis_businesses(id) ON DELETE CASCADE,
                        contact_method TEXT NOT NULL,
                        contact_date TEXT NOT NULL,
                        outreach_status TEXT NOT NULL,
                        response_received TEXT NOT NULL DEFAULT '',
                        notes TEXT NOT NULL DEFAULT '',
                        next_followup_date TEXT,
                        actor_name TEXT,
                        actor_role TEXT,
                        actor_employee_id TEXT,
                        created_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS leoaxis_followups (
                        id TEXT PRIMARY KEY,
                        lead_id TEXT NOT NULL REFERENCES leoaxis_businesses(id) ON DELETE CASCADE,
                        followup_date TEXT NOT NULL,
                        contact_person TEXT,
                        assigned_employee TEXT,
                        notes TEXT NOT NULL DEFAULT '',
                        status TEXT NOT NULL DEFAULT 'Scheduled',
                        created_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS leoaxis_activity_logs (
                        id TEXT PRIMARY KEY,
                        type TEXT NOT NULL,
                        title TEXT NOT NULL,
                        description TEXT NOT NULL,
                        timestamp TEXT NOT NULL,
                        meta TEXT NOT NULL DEFAULT '',
                        lead_id TEXT,
                        actor_name TEXT,
                        actor_role TEXT,
                        created_at TEXT NOT NULL
                    );
                    """
                )
                _INITIALIZED = True
                return

            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS employees (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    role_title TEXT NOT NULL DEFAULT 'Client Outreach Executive',
                    phone TEXT,
                    notes TEXT NOT NULL DEFAULT '',
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS pdf_imports (
                    id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    file_size INTEGER NOT NULL DEFAULT 0,
                    file_storage_path TEXT,
                    total_pages INTEGER NOT NULL DEFAULT 0,
                    extracted_count INTEGER NOT NULL DEFAULT 0,
                    imported_count INTEGER NOT NULL DEFAULT 0,
                    duplicate_count INTEGER NOT NULL DEFAULT 0,
                    failed_count INTEGER NOT NULL DEFAULT 0,
                    import_status TEXT NOT NULL DEFAULT 'completed',
                    error_message TEXT,
                    extracted_records_json TEXT NOT NULL DEFAULT '[]',
                    model_used TEXT,
                    warnings_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS businesses (
                    id TEXT PRIMARY KEY,
                    place_id TEXT,
                    business_name TEXT NOT NULL,
                    contact_person TEXT,
                    category TEXT NOT NULL,
                    sector TEXT,
                    phone TEXT,
                    alternate_phone TEXT,
                    email TEXT,
                    location TEXT NOT NULL,
                    city TEXT,
                    state TEXT,
                    country TEXT,
                    address TEXT,
                    website TEXT,
                    website_status TEXT NOT NULL DEFAULT 'Unknown',
                    google_maps_url TEXT,
                    rating REAL,
                    review_count INTEGER,
                    search_source TEXT,
                    source_pdf_id TEXT REFERENCES pdf_imports(id) ON DELETE SET NULL,
                    source_pdf_name TEXT,
                    source_page INTEGER,
                    raw_extracted_text TEXT,
                    priority TEXT NOT NULL DEFAULT 'Unverified',
                    outreach_status TEXT NOT NULL DEFAULT 'Not Contacted',
                    date_added TEXT NOT NULL,
                    notes TEXT NOT NULL DEFAULT '',
                    unverified_reason TEXT,
                    assigned_employee_id TEXT REFERENCES employees(id) ON DELETE SET NULL,
                    assigned_employee_name TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_businesses_place_id ON businesses(place_id);
                CREATE INDEX IF NOT EXISTS idx_businesses_source_pdf_id ON businesses(source_pdf_id);

                CREATE TABLE IF NOT EXISTS outreach_activities (
                    id TEXT PRIMARY KEY,
                    lead_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
                    contact_method TEXT NOT NULL,
                    contact_date TEXT NOT NULL,
                    outreach_status TEXT NOT NULL,
                    response_received TEXT NOT NULL DEFAULT '',
                    notes TEXT NOT NULL DEFAULT '',
                    next_followup_date TEXT,
                    actor_name TEXT,
                    actor_role TEXT,
                    actor_employee_id TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS followups (
                    id TEXT PRIMARY KEY,
                    lead_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
                    followup_date TEXT NOT NULL,
                    contact_person TEXT,
                    assigned_employee TEXT,
                    notes TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'Scheduled',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS activity_logs (
                    id TEXT PRIMARY KEY,
                    type TEXT NOT NULL,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    timestamp TEXT NOT NULL,
                    meta TEXT NOT NULL DEFAULT '',
                    lead_id TEXT,
                    actor_name TEXT,
                    actor_role TEXT,
                    created_at TEXT NOT NULL
                );
                """
            )
            _ensure_column(
                conn,
                "businesses",
                "assigned_employee_id",
                "TEXT REFERENCES employees(id) ON DELETE SET NULL",
            )
            _ensure_column(conn, "businesses", "assigned_employee_name", "TEXT")
            _INITIALIZED = True
            _ensure_column(conn, "outreach_activities", "actor_name", "TEXT")
            _ensure_column(conn, "outreach_activities", "actor_role", "TEXT")
            _ensure_column(conn, "outreach_activities", "actor_employee_id", "TEXT")
            _ensure_column(conn, "activity_logs", "lead_id", "TEXT")
            _ensure_column(conn, "activity_logs", "actor_name", "TEXT")
            _ensure_column(conn, "activity_logs", "actor_role", "TEXT")
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_businesses_assigned_emp ON businesses(assigned_employee_id)"
            )


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _today_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), _PBKDF2_ITERATIONS
    ).hex()
    return f"pbkdf2_sha256${_PBKDF2_ITERATIONS}${salt}${digest}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, iters_s, salt_hex, expected_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        computed_hex = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            bytes.fromhex(salt_hex),
            int(iters_s),
        ).hex()
        return hmac.compare_digest(computed_hex, expected_hex)
    except Exception:
        return False


def _row_to_employee(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "roleTitle": row["role_title"] or "Client Outreach Executive",
        "phone": row["phone"],
        "notes": row["notes"] or "",
        "isActive": bool(row["is_active"]),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _row_to_lead(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "placeId": row["place_id"],
        "businessName": row["business_name"],
        "contactPerson": row["contact_person"],
        "category": row["category"],
        "sector": row["sector"],
        "phone": row["phone"],
        "alternatePhone": row["alternate_phone"],
        "email": row["email"],
        "location": row["location"],
        "city": row["city"],
        "state": row["state"],
        "country": row["country"],
        "address": row["address"],
        "website": row["website"],
        "websiteStatus": row["website_status"],
        "googleMapsUrl": row["google_maps_url"],
        "rating": row["rating"],
        "reviewCount": row["review_count"],
        "searchSource": row["search_source"],
        "sourcePdfId": row["source_pdf_id"],
        "sourcePdfName": row["source_pdf_name"],
        "sourcePage": row["source_page"],
        "rawExtractedText": row["raw_extracted_text"],
        "priority": row["priority"],
        "outreachStatus": row["outreach_status"],
        "dateAdded": row["date_added"],
        "notes": row["notes"] or "",
        "unverifiedReason": row["unverified_reason"],
        "assignedEmployeeId": row["assigned_employee_id"],
        "assignedEmployee": row["assigned_employee_name"],
    }


def _row_to_pdf_import(row: sqlite3.Row) -> dict[str, Any]:
    try:
        extracted_records = json.loads(row["extracted_records_json"] or "[]")
    except Exception:
        extracted_records = []
    try:
        warnings = json.loads(row["warnings_json"] or "[]")
    except Exception:
        warnings = []
    return {
        "id": row["id"],
        "filename": row["filename"],
        "fileSize": row["file_size"],
        "fileStoragePath": row["file_storage_path"],
        "totalPages": row["total_pages"],
        "extractedCount": row["extracted_count"],
        "importedCount": row["imported_count"],
        "duplicateCount": row["duplicate_count"],
        "failedCount": row["failed_count"],
        "importStatus": row["import_status"],
        "errorMessage": row["error_message"],
        "extractedRecords": extracted_records,
        "modelUsed": row["model_used"],
        "warnings": warnings,
        "createdAt": row["created_at"],
    }


def _row_to_outreach(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "leadId": row["lead_id"],
        "contactMethod": row["contact_method"],
        "contactDate": row["contact_date"],
        "outreachStatus": row["outreach_status"],
        "responseReceived": row["response_received"] or "",
        "notes": row["notes"] or "",
        "nextFollowUpDate": row["next_followup_date"],
        "actorName": row["actor_name"],
        "actorRole": row["actor_role"],
        "createdAt": row["created_at"],
    }


def _row_to_followup(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "leadId": row["lead_id"],
        "followUpDate": row["followup_date"],
        "contactPerson": row["contact_person"],
        "assignedEmployee": row["assigned_employee"],
        "notes": row["notes"] or "",
        "status": row["status"],
        "createdAt": row["created_at"],
    }


def _row_to_activity(row: sqlite3.Row) -> dict[str, Any]:
    created_at = row["created_at"]
    return {
        "id": row["id"],
        "type": row["type"],
        "title": row["title"],
        "description": row["description"],
        "timestamp": _format_ist_timestamp(created_at),
        "meta": row["meta"] or "",
        "leadId": row["lead_id"],
        "actorName": row["actor_name"],
        "actorRole": row["actor_role"],
        "createdAt": created_at,
    }


def _insert_activity(
    conn: sqlite3.Connection,
    act_type: str,
    title: str,
    description: str,
    meta: str,
    *,
    lead_id: Optional[str] = None,
    actor_name: Optional[str] = None,
    actor_role: Optional[str] = None,
) -> None:
    now = _now_iso()
    ts = _format_ist_timestamp(now)
    conn.execute(
        """
        INSERT INTO activity_logs (
            id, type, title, description, timestamp, meta, lead_id, actor_name, actor_role, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            f"act-{uuid.uuid4().hex[:10]}",
            act_type,
            title,
            description,
            ts,
            meta,
            lead_id,
            actor_name,
            actor_role,
            now,
        ),
    )


def _hydrate_lead_dates(
    leads: list[dict[str, Any]],
    outreach: list[dict[str, Any]],
    followups: list[dict[str, Any]],
) -> None:
    for lead in leads:
        lid = lead["id"]
        contact_dates = sorted(
            [o["contactDate"] for o in outreach if o["leadId"] == lid],
            reverse=True,
        )
        sched_dates = sorted(
            [
                f["followUpDate"]
                for f in followups
                if f["leadId"] == lid and f["status"] == "Scheduled"
            ]
        )
        lead["lastContactedDate"] = contact_dates[0] if contact_dates else None
        lead["nextFollowUpDate"] = sched_dates[0] if sched_dates else None


def _compute_employee_stats(
    emp_id: str,
    leads: list[dict[str, Any]],
    outreach: list[dict[str, Any]],
    followups: list[dict[str, Any]],
) -> dict[str, Any]:
    today = _today_iso()
    emp_leads = [l for l in leads if l.get("assignedEmployeeId") == emp_id]
    emp_lead_ids = {l["id"] for l in emp_leads}
    emp_outreach = [o for o in outreach if o["leadId"] in emp_lead_ids]
    emp_followups = [f for f in followups if f["leadId"] in emp_lead_ids]

    total = len(emp_leads)
    high_priority = sum(1 for l in emp_leads if l.get("priority") == "High")
    contacted = sum(1 for l in emp_leads if l.get("outreachStatus") != "Not Contacted")
    interested = sum(1 for l in emp_leads if l.get("outreachStatus") == "Interested")
    converted = sum(1 for l in emp_leads if l.get("outreachStatus") == "Converted")
    followups_due = sum(
        1
        for f in emp_followups
        if f.get("status") == "Scheduled" and f.get("followUpDate", "") <= today
    )
    followups_scheduled = sum(1 for f in emp_followups if f.get("status") == "Scheduled")
    conversion_rate = round((converted / total) * 100, 1) if total > 0 else 0.0
    last_outreach_at = max((o["createdAt"] for o in emp_outreach), default=None)

    return {
        "assignedLeadsCount": total,
        "highPriorityCount": high_priority,
        "contactedCount": contacted,
        "interestedCount": interested,
        "convertedCount": converted,
        "followUpsDueCount": followups_due,
        "followUpsScheduledCount": followups_scheduled,
        "outreachLoggedCount": len(emp_outreach),
        "conversionRate": conversion_rate,
        "lastActivityAt": last_outreach_at,
    }


def _build_employees_with_stats(
    conn: sqlite3.Connection,
    leads: list[dict[str, Any]],
    outreach: list[dict[str, Any]],
    followups: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    emp_rows = conn.execute(
        "SELECT * FROM employees ORDER BY created_at DESC"
    ).fetchall()
    result: list[dict[str, Any]] = []
    for row in emp_rows:
        emp = _row_to_employee(row)
        emp["stats"] = _compute_employee_stats(emp["id"], leads, outreach, followups)
        result.append(emp)
    return result


def verify_employee_login(
    email: str, password: str
) -> tuple[Optional[dict[str, Any]], Optional[str]]:
    init_workspace_db()
    clean_email = email.strip().lower()
    with _DB_LOCK:
        with _get_conn() as conn:
            row = conn.execute(
                "SELECT * FROM employees WHERE lower(email) = ? LIMIT 1",
                (clean_email,),
            ).fetchone()
            if not row:
                return None, None
            if not _verify_password(password, row["password_hash"]):
                return None, None
            if not bool(row["is_active"]):
                return None, "deactivated"
            return _row_to_employee(row), None


def get_employee_by_id(employee_id: str) -> Optional[dict[str, Any]]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            row = conn.execute(
                "SELECT * FROM employees WHERE id = ? LIMIT 1",
                (employee_id,),
            ).fetchone()
            return _row_to_employee(row) if row else None


def list_employees() -> dict[str, Any]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            leads = [
                _row_to_lead(r)
                for r in conn.execute("SELECT * FROM businesses ORDER BY created_at DESC").fetchall()
            ]
            outreach = [
                _row_to_outreach(r)
                for r in conn.execute(
                    "SELECT * FROM outreach_activities ORDER BY created_at DESC"
                ).fetchall()
            ]
            followups = [
                _row_to_followup(r)
                for r in conn.execute(
                    "SELECT * FROM followups ORDER BY followup_date ASC, created_at DESC"
                ).fetchall()
            ]
            employees = _build_employees_with_stats(conn, leads, outreach, followups)
            unassigned = sum(1 for l in leads if not l.get("assignedEmployeeId"))
            return {"employees": employees, "unassignedLeadsCount": unassigned}


def create_employee(payload: dict[str, Any], admin_email: str) -> dict[str, Any]:
    init_workspace_db()
    name = (payload.get("name") or "").strip()
    email = (payload.get("email") or "").strip().lower()
    password = str(payload.get("password") or "")
    role_title = (payload.get("roleTitle") or "Client Outreach Executive").strip()
    phone = (payload.get("phone") or "").strip() or None
    notes = (payload.get("notes") or "").strip()
    is_active = bool(payload.get("isActive", True))

    if len(name) < 2:
        raise WorkspaceDbError("Employee name must be at least 2 characters.", 400)
    if "@" not in email or "." not in email.split("@")[-1]:
        raise WorkspaceDbError("Please provide a valid employee login email.", 400)
    if email == admin_email.strip().lower():
        raise WorkspaceDbError("Cannot use the main administrator email for an employee account.", 400)
    if len(password) < 4:
        raise WorkspaceDbError("Employee password must be at least 4 characters.", 400)

    now = _now_iso()
    emp_id = f"emp-{uuid.uuid4().hex[:10]}"
    pw_hash = _hash_password(password)

    with _DB_LOCK:
        with _get_conn() as conn:
            dup = conn.execute(
                "SELECT id FROM employees WHERE lower(email) = ? LIMIT 1", (email,)
            ).fetchone()
            if dup:
                raise WorkspaceDbError(
                    f"An employee with email '{email}' already exists.", 409
                )

            conn.execute(
                """
                INSERT INTO employees (
                    id, name, email, password_hash, role_title, phone, notes,
                    is_active, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    emp_id,
                    name,
                    email,
                    pw_hash,
                    role_title,
                    phone,
                    notes,
                    1 if is_active else 0,
                    now,
                    now,
                ),
            )
            _insert_activity(
                conn,
                "discovered",
                "Employee profile created",
                f"Created employee account for {name} ({email}).",
                "Team",
                actor_name="LeoAxis Admin",
                actor_role="admin",
            )
            row = conn.execute("SELECT * FROM employees WHERE id = ?", (emp_id,)).fetchone()
            emp = _row_to_employee(row)
            emp["stats"] = _compute_employee_stats(emp_id, [], [], [])
            return emp


def update_employee(
    employee_id: str, payload: dict[str, Any], admin_email: str
) -> dict[str, Any]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute(
                "SELECT * FROM employees WHERE id = ? LIMIT 1", (employee_id,)
            ).fetchone()
            if not existing:
                raise WorkspaceDbError("Employee profile not found.", 404)

            next_name = (payload.get("name", existing["name"]) or "").strip()
            if len(next_name) < 2:
                raise WorkspaceDbError("Employee name must be at least 2 characters.", 400)

            next_email = (payload.get("email", existing["email"]) or "").strip().lower()
            if "@" not in next_email or "." not in next_email.split("@")[-1]:
                raise WorkspaceDbError("Please provide a valid employee login email.", 400)
            if next_email == admin_email.strip().lower():
                raise WorkspaceDbError(
                    "Cannot use the main administrator email for an employee account.", 400
                )

            conflict = conn.execute(
                "SELECT id FROM employees WHERE lower(email) = ? AND id != ? LIMIT 1",
                (next_email, employee_id),
            ).fetchone()
            if conflict:
                raise WorkspaceDbError(
                    f"Another employee already uses '{next_email}'.", 409
                )

            next_role_title = (
                payload.get("roleTitle", existing["role_title"]) or "Client Outreach Executive"
            ).strip()
            next_phone = (
                (payload["phone"] or "").strip() or None
                if "phone" in payload
                else existing["phone"]
            )
            next_notes = (
                (payload["notes"] or "").strip()
                if "notes" in payload
                else (existing["notes"] or "")
            )
            next_active = (
                1 if bool(payload["isActive"]) else 0
                if "isActive" in payload
                else existing["is_active"]
            )

            next_hash = existing["password_hash"]
            if payload.get("password"):
                new_pw = str(payload["password"])
                if len(new_pw) < 4:
                    raise WorkspaceDbError("Password must be at least 4 characters.", 400)
                next_hash = _hash_password(new_pw)

            now = _now_iso()
            conn.execute(
                """
                UPDATE employees SET
                    name = ?, email = ?, password_hash = ?, role_title = ?,
                    phone = ?, notes = ?, is_active = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    next_name,
                    next_email,
                    next_hash,
                    next_role_title,
                    next_phone,
                    next_notes,
                    next_active,
                    now,
                    employee_id,
                ),
            )

            if next_name != existing["name"]:
                conn.execute(
                    "UPDATE businesses SET assigned_employee_name = ? WHERE assigned_employee_id = ?",
                    (next_name, employee_id),
                )
                conn.execute(
                    """
                    UPDATE followups SET assigned_employee = ?
                    WHERE lead_id IN (SELECT id FROM businesses WHERE assigned_employee_id = ?)
                    """,
                    (next_name, employee_id),
                )

            _insert_activity(
                conn,
                "priority",
                "Employee profile updated",
                f"Updated profile settings for {next_name}.",
                "Team",
                actor_name="LeoAxis Admin",
                actor_role="admin",
            )

            leads = [
                _row_to_lead(r)
                for r in conn.execute("SELECT * FROM businesses ORDER BY created_at DESC").fetchall()
            ]
            outreach = [
                _row_to_outreach(r)
                for r in conn.execute("SELECT * FROM outreach_activities ORDER BY created_at DESC").fetchall()
            ]
            followups = [
                _row_to_followup(r)
                for r in conn.execute("SELECT * FROM followups ORDER BY followup_date ASC").fetchall()
            ]
            row = conn.execute("SELECT * FROM employees WHERE id = ?", (employee_id,)).fetchone()
            emp = _row_to_employee(row)
            emp["stats"] = _compute_employee_stats(employee_id, leads, outreach, followups)
            return emp


def delete_employee(employee_id: str) -> bool:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute(
                "SELECT name FROM employees WHERE id = ? LIMIT 1", (employee_id,)
            ).fetchone()
            if not existing:
                return False
            conn.execute(
                "UPDATE businesses SET assigned_employee_id = NULL, assigned_employee_name = NULL WHERE assigned_employee_id = ?",
                (employee_id,),
            )
            conn.execute("DELETE FROM employees WHERE id = ?", (employee_id,))
            _insert_activity(
                conn,
                "deleted",
                "Employee profile removed",
                f"Removed employee {existing['name']} (assigned leads preserved as unassigned).",
                "Team",
                actor_name="LeoAxis Admin",
                actor_role="admin",
            )
            return True


def get_employee_details(employee_id: str) -> Optional[dict[str, Any]]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            emp_row = conn.execute(
                "SELECT * FROM employees WHERE id = ? LIMIT 1", (employee_id,)
            ).fetchone()
            if not emp_row:
                return None

            leads = [
                _row_to_lead(r)
                for r in conn.execute(
                    "SELECT * FROM businesses WHERE assigned_employee_id = ? ORDER BY created_at DESC",
                    (employee_id,),
                ).fetchall()
            ]
            outreach = [
                _row_to_outreach(r)
                for r in conn.execute(
                    """
                    SELECT oa.* FROM outreach_activities oa
                    JOIN businesses b ON b.id = oa.lead_id
                    WHERE b.assigned_employee_id = ?
                    ORDER BY oa.created_at DESC
                    """,
                    (employee_id,),
                ).fetchall()
            ]
            followups = [
                _row_to_followup(r)
                for r in conn.execute(
                    """
                    SELECT f.* FROM followups f
                    JOIN businesses b ON b.id = f.lead_id
                    WHERE b.assigned_employee_id = ?
                    ORDER BY f.followup_date ASC, f.created_at DESC
                    """,
                    (employee_id,),
                ).fetchall()
            ]
            emp_name = emp_row["name"]
            activities = [
                _row_to_activity(r)
                for r in conn.execute(
                    """
                    SELECT DISTINCT al.* FROM activity_logs al
                    LEFT JOIN businesses b ON b.id = al.lead_id
                    WHERE b.assigned_employee_id = ?
                       OR (al.actor_name = ? AND al.actor_role = 'employee')
                       OR (al.actor_role = 'admin' AND al.description LIKE ?)
                    ORDER BY al.created_at DESC LIMIT 250
                    """,
                    (employee_id, emp_name, f"%{emp_name}%"),
                ).fetchall()
            ]
            _hydrate_lead_dates(leads, outreach, followups)
            emp = _row_to_employee(emp_row)
            emp["stats"] = _compute_employee_stats(employee_id, leads, outreach, followups)
            return {
                "employee": emp,
                "leads": leads,
                "outreachActivities": outreach,
                "followUps": followups,
                "activities": activities,
            }


def assign_leads_to_employee(
    lead_ids: list[str], employee_id: Optional[str]
) -> dict[str, Any]:
    init_workspace_db()
    clean_ids = [lid.strip() for lid in lead_ids if isinstance(lid, str) and lid.strip()]
    if not clean_ids:
        raise WorkspaceDbError("Select at least one business lead to assign.", 400)

    clean_emp_id = employee_id.strip() if isinstance(employee_id, str) and employee_id.strip() else None

    with _DB_LOCK:
        with _get_conn() as conn:
            emp_name: Optional[str] = None
            emp_dict: Optional[dict[str, Any]] = None
            if clean_emp_id:
                emp_row = conn.execute(
                    "SELECT * FROM employees WHERE id = ? LIMIT 1", (clean_emp_id,)
                ).fetchone()
                if not emp_row:
                    raise WorkspaceDbError("Target employee profile not found.", 404)
                emp_name = emp_row["name"]
                emp_dict = _row_to_employee(emp_row)

            placeholders = ",".join("?" for _ in clean_ids)
            conn.execute(
                f"""
                UPDATE businesses
                SET assigned_employee_id = ?, assigned_employee_name = ?
                WHERE id IN ({placeholders})
                """,
                [clean_emp_id, emp_name, *clean_ids],
            )
            conn.execute(
                f"""
                UPDATE followups
                SET assigned_employee = ?
                WHERE lead_id IN ({placeholders}) AND status = 'Scheduled'
                """,
                [emp_name, *clean_ids],
            )

            count_row = conn.execute(
                f"SELECT COUNT(*) AS cnt FROM businesses WHERE id IN ({placeholders})",
                clean_ids,
            ).fetchone()
            count = int(count_row["cnt"]) if count_row else 0

            if emp_name:
                _insert_activity(
                    conn,
                    "priority",
                    "Clients assigned to employee",
                    f"Assigned {count} business lead(s) to {emp_name}.",
                    "Assignment",
                    lead_id=clean_ids[0] if len(clean_ids) == 1 else None,
                    actor_name="LeoAxis Admin",
                    actor_role="admin",
                )
            else:
                _insert_activity(
                    conn,
                    "priority",
                    "Clients unassigned",
                    f"Unassigned {count} business lead(s).",
                    "Assignment",
                    actor_name="LeoAxis Admin",
                    actor_role="admin",
                )

            updated_rows = conn.execute(
                f"SELECT * FROM businesses WHERE id IN ({placeholders})",
                clean_ids,
            ).fetchall()
            return {
                "updatedCount": count,
                "employee": emp_dict,
                "leads": [_row_to_lead(r) for r in updated_rows],
            }


def get_workspace_state(
    role: str = "admin", employee_id: Optional[str] = None
) -> dict[str, Any]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            if role == "employee":
                if not employee_id:
                    return {
                        "leads": [],
                        "pdfImports": [],
                        "outreachActivities": [],
                        "followUps": [],
                        "activities": [],
                        "employees": [],
                    }
                leads = [
                    _row_to_lead(r)
                    for r in conn.execute(
                        "SELECT * FROM businesses WHERE assigned_employee_id = ? ORDER BY created_at DESC",
                        (employee_id,),
                    ).fetchall()
                ]
                outreach = [
                    _row_to_outreach(r)
                    for r in conn.execute(
                        """
                        SELECT oa.* FROM outreach_activities oa
                        JOIN businesses b ON b.id = oa.lead_id
                        WHERE b.assigned_employee_id = ?
                        ORDER BY oa.created_at DESC
                        """,
                        (employee_id,),
                    ).fetchall()
                ]
                followups = [
                    _row_to_followup(r)
                    for r in conn.execute(
                        """
                        SELECT f.* FROM followups f
                        JOIN businesses b ON b.id = f.lead_id
                        WHERE b.assigned_employee_id = ?
                        ORDER BY f.followup_date ASC, f.created_at DESC
                        """,
                        (employee_id,),
                    ).fetchall()
                ]
                activities = [
                    _row_to_activity(r)
                    for r in conn.execute(
                        """
                        SELECT al.* FROM activity_logs al
                        JOIN businesses b ON b.id = al.lead_id
                        WHERE b.assigned_employee_id = ?
                        ORDER BY al.created_at DESC LIMIT 100
                        """,
                        (employee_id,),
                    ).fetchall()
                ]
                _hydrate_lead_dates(leads, outreach, followups)
                return {
                    "leads": leads,
                    "pdfImports": [],
                    "outreachActivities": outreach,
                    "followUps": followups,
                    "activities": activities,
                    "employees": [],
                }

            leads = [
                _row_to_lead(r)
                for r in conn.execute("SELECT * FROM businesses ORDER BY created_at DESC").fetchall()
            ]
            pdf_rows = conn.execute(
                "SELECT * FROM pdf_imports ORDER BY created_at DESC"
            ).fetchall()
            outreach = [
                _row_to_outreach(r)
                for r in conn.execute(
                    "SELECT * FROM outreach_activities ORDER BY created_at DESC"
                ).fetchall()
            ]
            followups = [
                _row_to_followup(r)
                for r in conn.execute(
                    "SELECT * FROM followups ORDER BY followup_date ASC, created_at DESC"
                ).fetchall()
            ]
            act_rows = conn.execute(
                "SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 100"
            ).fetchall()

            _hydrate_lead_dates(leads, outreach, followups)
            employees = _build_employees_with_stats(conn, leads, outreach, followups)

            return {
                "leads": leads,
                "pdfImports": [_row_to_pdf_import(r) for r in pdf_rows],
                "outreachActivities": outreach,
                "followUps": followups,
                "activities": [_row_to_activity(r) for r in act_rows],
                "employees": employees,
            }


def create_discovered_lead(payload: dict[str, Any]) -> dict[str, Any]:
    init_workspace_db()
    place_id = (payload.get("placeId") or "").strip() or None
    now = _now_iso()
    today = _today_iso()
    req_emp_id = (payload.get("assignedEmployeeId") or "").strip() or None

    with _DB_LOCK:
        with _get_conn() as conn:
            if place_id:
                existing = conn.execute(
                    "SELECT * FROM businesses WHERE place_id = ? LIMIT 1",
                    (place_id,),
                ).fetchone()
                if existing:
                    return {"status": "duplicate", "lead": _row_to_lead(existing)}

            emp_name: Optional[str] = None
            if req_emp_id:
                emp_row = conn.execute(
                    "SELECT name FROM employees WHERE id = ? LIMIT 1", (req_emp_id,)
                ).fetchone()
                if emp_row:
                    emp_name = emp_row["name"]
                else:
                    req_emp_id = None

            lead_id = f"lead-{uuid.uuid4().hex[:12]}"
            website_status = payload.get("websiteStatus") or "Unknown"
            priority = payload.get("priority") or (
                "High"
                if website_status == "No Website"
                else ("Medium" if website_status == "Has Website" else "Unverified")
            )
            b_name = (payload.get("businessName") or "").strip() or "Untitled Business"
            src = payload.get("searchSource") or "Geoapify Places API"
            conn.execute(
                """
                INSERT INTO businesses (
                    id, place_id, business_name, contact_person, category, sector,
                    phone, alternate_phone, email, location, city, state, country,
                    address, website, website_status, google_maps_url, rating, review_count,
                    search_source, source_pdf_id, source_pdf_name, source_page,
                    raw_extracted_text, priority, outreach_status, date_added, notes,
                    unverified_reason, assigned_employee_id, assigned_employee_name, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    lead_id,
                    place_id,
                    b_name,
                    payload.get("contactPerson"),
                    (payload.get("category") or "General Business").strip(),
                    payload.get("sector"),
                    payload.get("phone"),
                    payload.get("alternatePhone"),
                    payload.get("email"),
                    (payload.get("location") or payload.get("city") or "Not available").strip(),
                    payload.get("city"),
                    payload.get("state"),
                    payload.get("country"),
                    payload.get("address"),
                    payload.get("website"),
                    website_status,
                    payload.get("googleMapsUrl"),
                    payload.get("rating"),
                    payload.get("reviewCount"),
                    src,
                    payload.get("sourcePdfId"),
                    payload.get("sourcePdfName"),
                    payload.get("sourcePage"),
                    payload.get("rawExtractedText"),
                    priority,
                    "Not Contacted",
                    today,
                    (payload.get("notes") or "").strip(),
                    payload.get("unverifiedReason"),
                    req_emp_id,
                    emp_name,
                    now,
                ),
            )
            _insert_activity(
                conn,
                "discovered",
                "Discovered lead saved",
                f"{b_name} saved from {src}.",
                "Places API",
                lead_id=lead_id,
                actor_name="LeoAxis Admin",
                actor_role="admin",
            )
            row = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            return {"status": "saved", "lead": _row_to_lead(row)}


def update_lead(
    lead_id: str,
    patch: dict[str, Any],
    *,
    role: str = "admin",
    employee_id: Optional[str] = None,
    actor_name: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    init_workspace_db()
    col_map = {
        "businessName": "business_name",
        "contactPerson": "contact_person",
        "category": "category",
        "sector": "sector",
        "phone": "phone",
        "alternatePhone": "alternate_phone",
        "email": "email",
        "location": "location",
        "city": "city",
        "state": "state",
        "country": "country",
        "address": "address",
        "website": "website",
        "websiteStatus": "website_status",
        "priority": "priority",
        "outreachStatus": "outreach_status",
        "notes": "notes",
    }

    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            if not existing:
                return None

            if role == "employee":
                if not employee_id or existing["assigned_employee_id"] != employee_id:
                    raise WorkspaceDbError(
                        "You can only update leads assigned to your profile.", 403
                    )
                if "assignedEmployeeId" in patch or "assignedEmployee" in patch:
                    raise WorkspaceDbError(
                        "Only administrators can reassign leads.", 403
                    )

            updates: list[str] = []
            values: list[Any] = []
            for js_key, db_col in col_map.items():
                if js_key in patch:
                    updates.append(f"{db_col} = ?")
                    values.append(patch[js_key])

            assigned_emp_changed = False
            next_emp_name: Optional[str] = existing["assigned_employee_name"]
            if role == "admin" and "assignedEmployeeId" in patch:
                target_emp_id = (patch["assignedEmployeeId"] or "").strip() or None
                if target_emp_id:
                    emp_row = conn.execute(
                        "SELECT id, name FROM employees WHERE id = ? LIMIT 1",
                        (target_emp_id,),
                    ).fetchone()
                    if not emp_row:
                        raise WorkspaceDbError("Target employee profile not found.", 404)
                    next_emp_name = emp_row["name"]
                else:
                    next_emp_name = None
                updates.append("assigned_employee_id = ?")
                values.append(target_emp_id)
                updates.append("assigned_employee_name = ?")
                values.append(next_emp_name)
                assigned_emp_changed = True

            if not updates:
                return _row_to_lead(existing)

            if any(k in patch for k in ("city", "state", "country")) and "location" not in patch:
                loc_parts = [
                    str(patch.get("city", existing["city"]) or "").strip(),
                    str(patch.get("state", existing["state"]) or "").strip(),
                    str(patch.get("country", existing["country"]) or "").strip(),
                ]
                loc_str = ", ".join(p for p in loc_parts if p)
                if loc_str:
                    updates.append("location = ?")
                    values.append(loc_str)

            values.append(lead_id)
            conn.execute(f"UPDATE businesses SET {', '.join(updates)} WHERE id = ?", values)

            if assigned_emp_changed:
                conn.execute(
                    "UPDATE followups SET assigned_employee = ? WHERE lead_id = ? AND status = 'Scheduled'",
                    (next_emp_name, lead_id),
                )

            b_name = patch.get("businessName") or existing["business_name"]
            actor_prefix = f"{actor_name}: " if (role == "employee" and actor_name) else ""
            if assigned_emp_changed and len(patch) == 1:
                _insert_activity(
                    conn,
                    "priority",
                    "Client assignment updated",
                    f"{b_name} assigned to {next_emp_name or 'Unassigned'}.",
                    "Assignment",
                    lead_id=lead_id,
                    actor_name=actor_name or "LeoAxis Admin",
                    actor_role=role,
                )
            elif "outreachStatus" in patch:
                _insert_activity(
                    conn,
                    "outreach",
                    "Outreach status updated",
                    f"{actor_prefix}{b_name} marked as {patch['outreachStatus']}.",
                    "Outreach",
                    lead_id=lead_id,
                    actor_name=actor_name,
                    actor_role=role,
                )
            elif "websiteStatus" in patch:
                _insert_activity(
                    conn,
                    "priority",
                    "Website verification updated",
                    f"{actor_prefix}{b_name} marked as {patch['websiteStatus']}.",
                    "Verification",
                    lead_id=lead_id,
                    actor_name=actor_name,
                    actor_role=role,
                )
            elif "priority" in patch and len(patch) == 1:
                _insert_activity(
                    conn,
                    "priority",
                    "Lead priority updated",
                    f"{actor_prefix}{b_name} priority set to {patch['priority']}.",
                    "Priority",
                    lead_id=lead_id,
                    actor_name=actor_name,
                    actor_role=role,
                )
            elif "notes" in patch and len(patch) == 1:
                _insert_activity(
                    conn,
                    "notes",
                    "Lead notes saved",
                    f"{actor_prefix}Updated notes for {b_name}.",
                    "Notes",
                    lead_id=lead_id,
                    actor_name=actor_name,
                    actor_role=role,
                )
            else:
                _insert_activity(
                    conn,
                    "priority",
                    "Lead details updated",
                    f"{actor_prefix}Updated business profile for {b_name}.",
                    "Edit Lead",
                    lead_id=lead_id,
                    actor_name=actor_name,
                    actor_role=role,
                )

            row = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            return _row_to_lead(row) if row else None


def delete_lead(lead_id: str) -> bool:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute(
                "SELECT business_name FROM businesses WHERE id = ?", (lead_id,)
            ).fetchone()
            if not existing:
                return False
            conn.execute("DELETE FROM businesses WHERE id = ?", (lead_id,))
            _insert_activity(
                conn,
                "deleted",
                "Lead removed",
                f"{existing['business_name']} removed from workspace.",
                "Removed",
                actor_name="LeoAxis Admin",
                actor_role="admin",
            )
            return True


def import_pdf_batch(payload: dict[str, Any]) -> dict[str, Any]:
    init_workspace_db()
    now = _now_iso()
    today = _today_iso()
    filename = (payload.get("filename") or "uploaded.pdf").strip()
    candidates = payload.get("candidates") or []
    assign_emp_id = (payload.get("assignEmployeeId") or "").strip() or None

    confirmed_new = [
        c
        for c in candidates
        if c.get("selected")
        and c.get("duplicateAction", "import") == "import"
        and not c.get("duplicateOfLeadId")
    ]
    dup_updates = [
        c
        for c in candidates
        if c.get("selected")
        and c.get("duplicateAction") == "update_existing"
        and c.get("duplicateOfLeadId")
    ]
    skipped_count = len(candidates) - len(confirmed_new) - len(dup_updates)
    extracted_count = len(candidates)
    imported_count = len(confirmed_new)
    duplicate_count = sum(1 for c in candidates if c.get("duplicateOfLeadId"))
    failed_count = sum(1 for c in candidates if "Invalid Record" in (c.get("flags") or []))
    import_status = payload.get("importStatus") or (
        "completed" if (imported_count > 0 or len(dup_updates) > 0) else "extracted"
    )

    import_id = f"pdf-{uuid.uuid4().hex[:12]}"
    inserted_leads: list[dict[str, Any]] = []

    with _DB_LOCK:
        with _get_conn() as conn:
            assign_emp_name: Optional[str] = None
            if assign_emp_id:
                emp_row = conn.execute(
                    "SELECT name FROM employees WHERE id = ? LIMIT 1", (assign_emp_id,)
                ).fetchone()
                if emp_row:
                    assign_emp_name = emp_row["name"]
                else:
                    assign_emp_id = None

            conn.execute(
                """
                INSERT INTO pdf_imports (
                    id, filename, file_size, file_storage_path, total_pages,
                    extracted_count, imported_count, duplicate_count, failed_count,
                    import_status, error_message, extracted_records_json, model_used,
                    warnings_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    import_id,
                    filename,
                    int(payload.get("fileSize") or 0),
                    payload.get("fileStoragePath"),
                    int(payload.get("totalPages") or 0),
                    extracted_count,
                    imported_count,
                    duplicate_count,
                    failed_count,
                    import_status,
                    payload.get("errorMessage"),
                    json.dumps(candidates),
                    payload.get("modelUsed"),
                    json.dumps(payload.get("warnings") or []),
                    now,
                ),
            )

            for cand in confirmed_new:
                lead_id = f"lead-pdf-{uuid.uuid4().hex[:12]}"
                web_status = cand.get("websiteStatus") or "Unknown"
                priority = (
                    "High"
                    if web_status == "No Website"
                    else ("Medium" if web_status == "Has Website" else "Unverified")
                )
                loc_parts = [
                    str(cand.get(k) or "").strip() for k in ("city", "state", "country")
                ]
                loc_label = (
                    ", ".join(p for p in loc_parts if p)
                    or cand.get("address")
                    or "Not available"
                )
                category = (cand.get("category") or cand.get("sector") or "General Business").strip()

                conn.execute(
                    """
                    INSERT INTO businesses (
                        id, place_id, business_name, contact_person, category, sector,
                        phone, alternate_phone, email, location, city, state, country,
                        address, website, website_status, google_maps_url, rating, review_count,
                        search_source, source_pdf_id, source_pdf_name, source_page,
                        raw_extracted_text, priority, outreach_status, date_added, notes,
                        unverified_reason, assigned_employee_id, assigned_employee_name, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        lead_id,
                        cand.get("placeId"),
                        (cand.get("businessName") or "Untitled Business").strip(),
                        cand.get("contactPerson"),
                        category,
                        cand.get("sector"),
                        cand.get("phone"),
                        cand.get("alternatePhone"),
                        cand.get("email"),
                        loc_label,
                        cand.get("city"),
                        cand.get("state"),
                        cand.get("country"),
                        cand.get("address"),
                        cand.get("website"),
                        web_status,
                        None,
                        None,
                        None,
                        f"PDF Import ({filename})",
                        import_id,
                        filename,
                        cand.get("sourcePage"),
                        cand.get("rawExtractedText"),
                        priority,
                        "Not Contacted",
                        today,
                        cand.get("additionalInfo") or "",
                        None,
                        assign_emp_id,
                        assign_emp_name,
                        now,
                    ),
                )
                row = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
                if row:
                    inserted_leads.append(_row_to_lead(row))

            for dup in dup_updates:
                target_id = dup.get("duplicateOfLeadId")
                existing = conn.execute(
                    "SELECT * FROM businesses WHERE id = ?", (target_id,)
                ).fetchone()
                if not existing:
                    continue
                next_web_status = dup.get("websiteStatus")
                if not next_web_status or next_web_status == "Unknown":
                    next_web_status = existing["website_status"]
                next_priority = (
                    "High"
                    if next_web_status == "No Website"
                    else ("Medium" if next_web_status == "Has Website" else existing["priority"])
                )
                next_notes = existing["notes"] or ""
                if dup.get("additionalInfo"):
                    next_notes = "\n".join(
                        p
                        for p in [next_notes, f"PDF Update ({filename}): {dup['additionalInfo']}"]
                        if p
                    )
                conn.execute(
                    """
                    UPDATE businesses SET
                        business_name = ?, contact_person = ?, phone = ?, alternate_phone = ?,
                        email = ?, category = ?, sector = ?, address = ?, city = ?,
                        state = ?, country = ?, website = ?, website_status = ?, priority = ?, notes = ?
                    WHERE id = ?
                    """,
                    (
                        dup.get("businessName") or existing["business_name"],
                        dup.get("contactPerson")
                        if dup.get("contactPerson") is not None
                        else existing["contact_person"],
                        dup.get("phone") if dup.get("phone") is not None else existing["phone"],
                        dup.get("alternatePhone")
                        if dup.get("alternatePhone") is not None
                        else existing["alternate_phone"],
                        dup.get("email") if dup.get("email") is not None else existing["email"],
                        dup.get("category") or existing["category"],
                        dup.get("sector")
                        if dup.get("sector") is not None
                        else existing["sector"],
                        dup.get("address")
                        if dup.get("address") is not None
                        else existing["address"],
                        dup.get("city") if dup.get("city") is not None else existing["city"],
                        dup.get("state") if dup.get("state") is not None else existing["state"],
                        dup.get("country")
                        if dup.get("country") is not None
                        else existing["country"],
                        dup.get("website")
                        if dup.get("website") is not None
                        else existing["website"],
                        next_web_status,
                        next_priority,
                        next_notes,
                        target_id,
                    ),
                )

            if import_status == "failed":
                _insert_activity(
                    conn,
                    "discovered",
                    "PDF extraction failed",
                    f"{filename}: {payload.get('errorMessage') or 'Extraction failed.'}",
                    "PDF Import",
                    actor_name="LeoAxis Admin",
                    actor_role="admin",
                )
            else:
                _insert_activity(
                    conn,
                    "discovered",
                    "PDF leads imported",
                    f"Imported {imported_count} new leads{f' and updated {len(dup_updates)} duplicates' if dup_updates else ''} from {filename}.",
                    "PDF Import",
                    actor_name="LeoAxis Admin",
                    actor_role="admin",
                )

            imp_row = conn.execute(
                "SELECT * FROM pdf_imports WHERE id = ?", (import_id,)
            ).fetchone()
            return {
                "importRecord": _row_to_pdf_import(imp_row),
                "importedCount": imported_count,
                "updatedDuplicateCount": len(dup_updates),
                "skippedCount": skipped_count,
                "insertedLeads": inserted_leads,
            }


def delete_pdf_import(import_id: str) -> bool:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute(
                "SELECT filename FROM pdf_imports WHERE id = ?", (import_id,)
            ).fetchone()
            if not existing:
                return False
            conn.execute(
                "UPDATE businesses SET source_pdf_id = NULL WHERE source_pdf_id = ?",
                (import_id,),
            )
            conn.execute("DELETE FROM pdf_imports WHERE id = ?", (import_id,))
            _insert_activity(
                conn,
                "discovered",
                "PDF import history removed",
                f"Removed import record for {existing['filename']} (imported leads preserved).",
                "Import History",
                actor_name="LeoAxis Admin",
                actor_role="admin",
            )
            return True


def create_outreach_activity(
    payload: dict[str, Any],
    *,
    role: str = "admin",
    employee_id: Optional[str] = None,
    actor_name: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    init_workspace_db()
    lead_id = payload.get("leadId")
    now = _now_iso()
    with _DB_LOCK:
        with _get_conn() as conn:
            lead = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            if not lead:
                return None

            if role == "employee":
                if not employee_id or lead["assigned_employee_id"] != employee_id:
                    raise WorkspaceDbError(
                        "You can only log outreach for leads assigned to you.", 403
                    )

            out_id = f"out-{uuid.uuid4().hex[:10]}"
            status = payload.get("outreachStatus") or "Contacted"
            method = payload.get("contactMethod") or "Call"
            contact_date = payload.get("contactDate") or _today_iso()
            next_fu = payload.get("nextFollowUpDate") or None
            notes = (payload.get("notes") or "").strip()
            assigned_name = lead["assigned_employee_name"] or (
                actor_name if role == "employee" else None
            )

            conn.execute(
                """
                INSERT INTO outreach_activities (
                    id, lead_id, contact_method, contact_date, outreach_status,
                    response_received, notes, next_followup_date,
                    actor_name, actor_role, actor_employee_id, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    out_id,
                    lead_id,
                    method,
                    contact_date,
                    status,
                    (payload.get("responseReceived") or "").strip(),
                    notes,
                    next_fu,
                    actor_name,
                    role,
                    employee_id,
                    now,
                ),
            )
            conn.execute(
                "UPDATE businesses SET outreach_status = ? WHERE id = ?", (status, lead_id)
            )

            fu_item = None
            if next_fu:
                fu_id = f"fu-{uuid.uuid4().hex[:10]}"
                conn.execute(
                    """
                    INSERT INTO followups (
                        id, lead_id, followup_date, contact_person, assigned_employee, notes, status, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        fu_id,
                        lead_id,
                        next_fu,
                        lead["contact_person"],
                        assigned_name,
                        notes or f"Follow-up after {method}",
                        "Scheduled",
                        now,
                    ),
                )
                fu_row = conn.execute("SELECT * FROM followups WHERE id = ?", (fu_id,)).fetchone()
                if fu_row:
                    fu_item = _row_to_followup(fu_row)

            actor_prefix = f"{actor_name}: " if (role == "employee" and actor_name) else ""
            _insert_activity(
                conn,
                "outreach",
                "Outreach activity logged",
                f"{actor_prefix}{method} logged for {lead['business_name']} ({status}).",
                method,
                lead_id=lead_id,
                actor_name=actor_name,
                actor_role=role,
            )
            out_row = conn.execute(
                "SELECT * FROM outreach_activities WHERE id = ?", (out_id,)
            ).fetchone()
            return {"activity": _row_to_outreach(out_row), "followUp": fu_item}


def create_followup(
    payload: dict[str, Any],
    *,
    role: str = "admin",
    employee_id: Optional[str] = None,
    actor_name: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    init_workspace_db()
    lead_id = payload.get("leadId")
    fu_date = payload.get("followUpDate")
    if not lead_id or not fu_date:
        return None
    now = _now_iso()
    with _DB_LOCK:
        with _get_conn() as conn:
            lead = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            if not lead:
                return None

            if role == "employee":
                if not employee_id or lead["assigned_employee_id"] != employee_id:
                    raise WorkspaceDbError(
                        "You can only schedule follow-ups for leads assigned to you.", 403
                    )

            fu_id = f"fu-{uuid.uuid4().hex[:10]}"
            assigned_name = lead["assigned_employee_name"] or (
                actor_name if role == "employee" else None
            )
            conn.execute(
                """
                INSERT INTO followups (
                    id, lead_id, followup_date, contact_person, assigned_employee, notes, status, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    fu_id,
                    lead_id,
                    fu_date,
                    lead["contact_person"],
                    assigned_name,
                    (payload.get("notes") or "").strip(),
                    "Scheduled",
                    now,
                ),
            )
            actor_prefix = f"{actor_name}: " if (role == "employee" and actor_name) else ""
            _insert_activity(
                conn,
                "followup",
                "Follow-up scheduled",
                f"{actor_prefix}{lead['business_name']} scheduled for {fu_date}.",
                "Follow-up",
                lead_id=lead_id,
                actor_name=actor_name,
                actor_role=role,
            )
            row = conn.execute("SELECT * FROM followups WHERE id = ?", (fu_id,)).fetchone()
            return _row_to_followup(row) if row else None


def update_followup(
    followup_id: str,
    patch: dict[str, Any],
    *,
    role: str = "admin",
    employee_id: Optional[str] = None,
    actor_name: Optional[str] = None,
) -> Optional[dict[str, Any]]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute(
                "SELECT * FROM followups WHERE id = ?", (followup_id,)
            ).fetchone()
            if not existing:
                return None
            lead = conn.execute(
                "SELECT business_name, assigned_employee_id FROM businesses WHERE id = ?",
                (existing["lead_id"],),
            ).fetchone()
            if role == "employee":
                if not lead or not employee_id or lead["assigned_employee_id"] != employee_id:
                    raise WorkspaceDbError(
                        "You can only update follow-ups for leads assigned to you.", 403
                    )

            b_name = lead["business_name"] if lead else "Business"
            next_date = patch.get("followUpDate", existing["followup_date"])
            next_status = patch.get("status", existing["status"])
            conn.execute(
                "UPDATE followups SET followup_date = ?, status = ? WHERE id = ?",
                (next_date, next_status, followup_id),
            )

            actor_prefix = f"{actor_name}: " if (role == "employee" and actor_name) else ""
            if "followUpDate" in patch:
                _insert_activity(
                    conn,
                    "followup",
                    "Follow-up rescheduled",
                    f"{actor_prefix}{b_name} moved to {next_date}.",
                    "Follow-up",
                    lead_id=existing["lead_id"],
                    actor_name=actor_name,
                    actor_role=role,
                )
            elif next_status == "Completed":
                _insert_activity(
                    conn,
                    "followup",
                    "Follow-up completed",
                    f"{actor_prefix}Completed follow-up for {b_name}.",
                    "Completed",
                    lead_id=existing["lead_id"],
                    actor_name=actor_name,
                    actor_role=role,
                )
            elif next_status == "Cancelled":
                _insert_activity(
                    conn,
                    "followup",
                    "Follow-up cancelled",
                    f"{actor_prefix}Cancelled scheduled follow-up for {b_name}.",
                    "Cancelled",
                    lead_id=existing["lead_id"],
                    actor_name=actor_name,
                    actor_role=role,
                )

            row = conn.execute(
                "SELECT * FROM followups WHERE id = ?", (followup_id,)
            ).fetchone()
            return _row_to_followup(row) if row else None
