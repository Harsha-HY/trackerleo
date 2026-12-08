import json
import os
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

_DB_LOCK = threading.Lock()


def _resolve_db_path() -> Path:
    base_dir = os.environ.get("DATA_DIR", "").strip()
    if not base_dir:
        base_dir = str(Path(__file__).resolve().parent.parent / "data")
    Path(base_dir).mkdir(parents=True, exist_ok=True)
    return Path(base_dir) / "leoaxis_workspace.db"


@contextmanager
def _get_conn():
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


def init_workspace_db() -> None:
    """Create shared workspace tables idempotently without touching external/Litestream tables."""
    with _DB_LOCK:
        with _get_conn() as conn:
            conn.executescript(
                """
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
                    created_at TEXT NOT NULL
                );
                """
            )


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _today_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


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
    return {
        "id": row["id"],
        "type": row["type"],
        "title": row["title"],
        "description": row["description"],
        "timestamp": row["timestamp"],
        "meta": row["meta"] or "",
    }


def _insert_activity(conn: sqlite3.Connection, act_type: str, title: str, description: str, meta: str) -> None:
    now = _now_iso()
    ts = datetime.now(timezone.utc).strftime("%I:%M %p UTC")
    conn.execute(
        """
        INSERT INTO activity_logs (id, type, title, description, timestamp, meta, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (f"act-{uuid.uuid4().hex[:10]}", act_type, title, description, ts, meta, now),
    )


def get_workspace_state() -> dict[str, Any]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            leads_rows = conn.execute(
                "SELECT * FROM businesses ORDER BY created_at DESC"
            ).fetchall()
            pdf_rows = conn.execute(
                "SELECT * FROM pdf_imports ORDER BY created_at DESC"
            ).fetchall()
            out_rows = conn.execute(
                "SELECT * FROM outreach_activities ORDER BY created_at DESC"
            ).fetchall()
            fu_rows = conn.execute(
                "SELECT * FROM followups ORDER BY followup_date ASC, created_at DESC"
            ).fetchall()
            act_rows = conn.execute(
                "SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 30"
            ).fetchall()

            leads = [_row_to_lead(r) for r in leads_rows]
            outreach = [_row_to_outreach(r) for r in out_rows]
            followups = [_row_to_followup(r) for r in fu_rows]

            # Hydrate computed contact/follow-up dates consistently
            for lead in leads:
                lid = lead["id"]
                contact_dates = sorted(
                    [o["contactDate"] for o in outreach if o["leadId"] == lid],
                    reverse=True,
                )
                sched_dates = sorted(
                    [f["followUpDate"] for f in followups if f["leadId"] == lid and f["status"] == "Scheduled"]
                )
                lead["lastContactedDate"] = contact_dates[0] if contact_dates else None
                lead["nextFollowUpDate"] = sched_dates[0] if sched_dates else None

            return {
                "leads": leads,
                "pdfImports": [_row_to_pdf_import(r) for r in pdf_rows],
                "outreachActivities": outreach,
                "followUps": followups,
                "activities": [_row_to_activity(r) for r in act_rows],
            }


def create_discovered_lead(payload: dict[str, Any]) -> dict[str, Any]:
    init_workspace_db()
    place_id = (payload.get("placeId") or "").strip() or None
    now = _now_iso()
    today = _today_iso()

    with _DB_LOCK:
        with _get_conn() as conn:
            if place_id:
                existing = conn.execute(
                    "SELECT * FROM businesses WHERE place_id = ? LIMIT 1",
                    (place_id,),
                ).fetchone()
                if existing:
                    return {"status": "duplicate", "lead": _row_to_lead(existing)}

            lead_id = f"lead-{uuid.uuid4().hex[:12]}"
            website_status = payload.get("websiteStatus") or "Unknown"
            priority = payload.get("priority") or (
                "High" if website_status == "No Website" else ("Medium" if website_status == "Has Website" else "Unverified")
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
                    unverified_reason, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    now,
                ),
            )
            _insert_activity(conn, "discovered", "Discovered lead saved", f"{b_name} saved from {src}.", "Places API")
            row = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            return {"status": "saved", "lead": _row_to_lead(row)}


def update_lead(lead_id: str, patch: dict[str, Any]) -> Optional[dict[str, Any]]:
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

    updates: list[str] = []
    values: list[Any] = []
    for js_key, db_col in col_map.items():
        if js_key in patch:
            updates.append(f"{db_col} = ?")
            values.append(patch[js_key])

    if not updates:
        return None

    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            if not existing:
                return None

            # Keep location coherent when city/state/country updated together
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

            b_name = patch.get("businessName") or existing["business_name"]
            if "outreachStatus" in patch:
                _insert_activity(conn, "outreach", "Outreach status updated", f"{b_name} marked as {patch['outreachStatus']}.", "Outreach")
            elif "websiteStatus" in patch:
                _insert_activity(conn, "priority", "Website verification updated", f"{b_name} marked as {patch['websiteStatus']}.", "Verification")
            elif "priority" in patch and len(patch) == 1:
                _insert_activity(conn, "priority", "Lead priority updated", f"{b_name} priority set to {patch['priority']}.", "Priority")
            elif "notes" in patch and len(patch) == 1:
                _insert_activity(conn, "notes", "Lead notes saved", f"Updated notes for {b_name}.", "Notes")
            else:
                _insert_activity(conn, "priority", "Lead details updated", f"Updated business profile for {b_name}.", "Edit Lead")

            row = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            return _row_to_lead(row) if row else None


def delete_lead(lead_id: str) -> bool:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute("SELECT business_name FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            if not existing:
                return False
            conn.execute("DELETE FROM businesses WHERE id = ?", (lead_id,))
            _insert_activity(conn, "deleted", "Lead removed", f"{existing['business_name']} removed from workspace.", "Removed")
            return True


def import_pdf_batch(payload: dict[str, Any]) -> dict[str, Any]:
    init_workspace_db()
    now = _now_iso()
    today = _today_iso()
    filename = (payload.get("filename") or "uploaded.pdf").strip()
    candidates = payload.get("candidates") or []

    confirmed_new = [
        c for c in candidates
        if c.get("selected") and c.get("duplicateAction", "import") == "import" and not c.get("duplicateOfLeadId")
    ]
    dup_updates = [
        c for c in candidates
        if c.get("selected") and c.get("duplicateAction") == "update_existing" and c.get("duplicateOfLeadId")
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
                    str(cand.get(k) or "").strip()
                    for k in ("city", "state", "country")
                ]
                loc_label = ", ".join(p for p in loc_parts if p) or cand.get("address") or "Not available"
                category = (cand.get("category") or cand.get("sector") or "General Business").strip()

                conn.execute(
                    """
                    INSERT INTO businesses (
                        id, place_id, business_name, contact_person, category, sector,
                        phone, alternate_phone, email, location, city, state, country,
                        address, website, website_status, google_maps_url, rating, review_count,
                        search_source, source_pdf_id, source_pdf_name, source_page,
                        raw_extracted_text, priority, outreach_status, date_added, notes,
                        unverified_reason, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                        now,
                    ),
                )
                row = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
                if row:
                    inserted_leads.append(_row_to_lead(row))

            for dup in dup_updates:
                target_id = dup.get("duplicateOfLeadId")
                existing = conn.execute("SELECT * FROM businesses WHERE id = ?", (target_id,)).fetchone()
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
                        p for p in [next_notes, f"PDF Update ({filename}): {dup['additionalInfo']}"] if p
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
                        dup.get("contactPerson") if dup.get("contactPerson") is not None else existing["contact_person"],
                        dup.get("phone") if dup.get("phone") is not None else existing["phone"],
                        dup.get("alternatePhone") if dup.get("alternatePhone") is not None else existing["alternate_phone"],
                        dup.get("email") if dup.get("email") is not None else existing["email"],
                        dup.get("category") or existing["category"],
                        dup.get("sector") if dup.get("sector") is not None else existing["sector"],
                        dup.get("address") if dup.get("address") is not None else existing["address"],
                        dup.get("city") if dup.get("city") is not None else existing["city"],
                        dup.get("state") if dup.get("state") is not None else existing["state"],
                        dup.get("country") if dup.get("country") is not None else existing["country"],
                        dup.get("website") if dup.get("website") is not None else existing["website"],
                        next_web_status,
                        next_priority,
                        next_notes,
                        target_id,
                    ),
                )

            if import_status == "failed":
                _insert_activity(conn, "discovered", "PDF extraction failed", f"{filename}: {payload.get('errorMessage') or 'Extraction failed.'}", "PDF Import")
            else:
                _insert_activity(
                    conn,
                    "discovered",
                    "PDF leads imported",
                    f"Imported {imported_count} new leads{f' and updated {len(dup_updates)} duplicates' if dup_updates else ''} from {filename}.",
                    "PDF Import",
                )

            imp_row = conn.execute("SELECT * FROM pdf_imports WHERE id = ?", (import_id,)).fetchone()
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
            existing = conn.execute("SELECT filename FROM pdf_imports WHERE id = ?", (import_id,)).fetchone()
            if not existing:
                return False
            conn.execute("UPDATE businesses SET source_pdf_id = NULL WHERE source_pdf_id = ?", (import_id,))
            conn.execute("DELETE FROM pdf_imports WHERE id = ?", (import_id,))
            _insert_activity(conn, "discovered", "PDF import history removed", f"Removed import record for {existing['filename']} (imported leads preserved).", "Import History")
            return True


def create_outreach_activity(payload: dict[str, Any]) -> Optional[dict[str, Any]]:
    init_workspace_db()
    lead_id = payload.get("leadId")
    now = _now_iso()
    with _DB_LOCK:
        with _get_conn() as conn:
            lead = conn.execute("SELECT * FROM businesses WHERE id = ?", (lead_id,)).fetchone()
            if not lead:
                return None

            out_id = f"out-{uuid.uuid4().hex[:10]}"
            status = payload.get("outreachStatus") or "Contacted"
            method = payload.get("contactMethod") or "Call"
            contact_date = payload.get("contactDate") or _today_iso()
            next_fu = payload.get("nextFollowUpDate") or None
            notes = (payload.get("notes") or "").strip()

            conn.execute(
                """
                INSERT INTO outreach_activities (
                    id, lead_id, contact_method, contact_date, outreach_status,
                    response_received, notes, next_followup_date, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    now,
                ),
            )
            conn.execute("UPDATE businesses SET outreach_status = ? WHERE id = ?", (status, lead_id))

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
                        None,
                        notes or f"Follow-up after {method}",
                        "Scheduled",
                        now,
                    ),
                )
                fu_row = conn.execute("SELECT * FROM followups WHERE id = ?", (fu_id,)).fetchone()
                if fu_row:
                    fu_item = _row_to_followup(fu_row)

            _insert_activity(conn, "outreach", "Outreach activity logged", f"{method} logged for {lead['business_name']} ({status}).", method)
            out_row = conn.execute("SELECT * FROM outreach_activities WHERE id = ?", (out_id,)).fetchone()
            return {"activity": _row_to_outreach(out_row), "followUp": fu_item}


def create_followup(payload: dict[str, Any]) -> Optional[dict[str, Any]]:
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
                    fu_date,
                    lead["contact_person"],
                    None,
                    (payload.get("notes") or "").strip(),
                    "Scheduled",
                    now,
                ),
            )
            _insert_activity(conn, "followup", "Follow-up scheduled", f"{lead['business_name']} scheduled for {fu_date}.", "Follow-up")
            row = conn.execute("SELECT * FROM followups WHERE id = ?", (fu_id,)).fetchone()
            return _row_to_followup(row) if row else None


def update_followup(followup_id: str, patch: dict[str, Any]) -> Optional[dict[str, Any]]:
    init_workspace_db()
    with _DB_LOCK:
        with _get_conn() as conn:
            existing = conn.execute("SELECT * FROM followups WHERE id = ?", (followup_id,)).fetchone()
            if not existing:
                return None
            lead = conn.execute("SELECT business_name FROM businesses WHERE id = ?", (existing["lead_id"],)).fetchone()
            b_name = lead["business_name"] if lead else "Business"

            next_date = patch.get("followUpDate", existing["followup_date"])
            next_status = patch.get("status", existing["status"])
            conn.execute(
                "UPDATE followups SET followup_date = ?, status = ? WHERE id = ?",
                (next_date, next_status, followup_id),
            )

            if "followUpDate" in patch:
                _insert_activity(conn, "followup", "Follow-up rescheduled", f"{b_name} moved to {next_date}.", "Follow-up")
            elif next_status == "Completed":
                _insert_activity(conn, "followup", "Follow-up completed", f"Completed follow-up for {b_name}.", "Completed")
            elif next_status == "Cancelled":
                _insert_activity(conn, "followup", "Follow-up cancelled", f"Cancelled scheduled follow-up for {b_name}.", "Cancelled")

            row = conn.execute("SELECT * FROM followups WHERE id = ?", (followup_id,)).fetchone()
            return _row_to_followup(row) if row else None
