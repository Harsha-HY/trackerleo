import logging
from typing import Any, Optional
from fastapi import Body, FastAPI, File, Header, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .auth_service import (
    AuthServiceError,
    AuthenticatedUser,
    authenticate_dashboard_user,
    verify_dashboard_token,
)
from .config import get_settings
from .gemini_service import (
    GeminiServiceError,
    discover_businesses_with_maps_grounding,
    parse_search_query_with_gemini,
)
from .pdf_service import extract_businesses_from_pdf_with_gemini
from .places_service import PlacesServiceError, search_businesses_with_places_api
from .rate_limiter import SlidingWindowRateLimiter
from .supabase_admin import (
    delete_auth_user_by_email,
    sync_auth_user,
    upload_pdf_to_storage,
)
from .schemas import (
    DashboardLoginRequest,
    DashboardLoginResponse,
    DashboardVerifyResponse,
    DiscoverSearchRequest,
    DiscoverSearchResponse,
    HealthResponse,
    ParseSearchRequest,
    ParsedSearchResponse,
    PdfExtractionResponse,
    PlacesSearchRequest,
    PlacesSearchResponse,
)
from .workspace_db import (
    WorkspaceDbError,
    assign_leads_to_employee,
    create_discovered_lead,
    create_employee as db_create_employee,
    create_followup,
    create_outreach_activity,
    delete_employee as db_delete_employee,
    delete_lead as db_delete_lead,
    delete_pdf_import as db_delete_pdf_import,
    get_employee_details,
    get_workspace_state,
    import_pdf_batch,
    init_workspace_db,
    list_employees,
    update_employee as db_update_employee,
    update_followup,
    update_lead as db_update_lead,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("leoaxis-backend")

settings = get_settings()
rate_limiter = SlidingWindowRateLimiter(
    max_requests=settings.rate_limit_requests,
    window_seconds=settings.rate_limit_window_seconds,
)

app = FastAPI(
    title="LeoAxis Smart Lead Generation API",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_workspace_db()


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def _require_authenticated_user(
    authorization: Optional[str],
) -> tuple[Optional[AuthenticatedUser], Optional[JSONResponse]]:
    user = verify_dashboard_token(_extract_bearer(authorization), settings)
    if not user:
        return None, JSONResponse(
            status_code=401, content={"detail": "Unauthorized workspace session."}
        )
    return user, None


def _require_admin_user(
    authorization: Optional[str], detail: str = "Administrator access required."
) -> tuple[Optional[AuthenticatedUser], Optional[JSONResponse]]:
    user, denied = _require_authenticated_user(authorization)
    if denied is not None:
        return None, denied
    assert user is not None
    if user.role != "admin":
        return None, JSONResponse(status_code=403, content={"detail": detail})
    return user, None


def _enforce_rate_limit(request: Request) -> Optional[JSONResponse]:
    client_ip = request.client.host if request.client else "unknown"
    allowed, retry_after = rate_limiter.check(client_ip)
    if not allowed:
        return JSONResponse(
            status_code=429,
            headers={"Retry-After": str(retry_after)},
            content={"detail": f"Rate limit exceeded. Try again in {retry_after} seconds."},
        )
    return None


@app.exception_handler(WorkspaceDbError)
async def workspace_db_error_handler(
    _request: Request, exc: WorkspaceDbError
) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    logger.error("Unhandled backend exception occurred.")
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred."},
    )


@app.get("/api/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        gemini_configured=settings.is_gemini_configured,
        places_configured=settings.is_places_configured,
        places_provider=settings.active_places_provider,
        model=settings.gemini_model,
    )


@app.post("/api/auth/login", response_model=DashboardLoginResponse)
async def dashboard_login(
    request: Request, body: DashboardLoginRequest
) -> DashboardLoginResponse | JSONResponse:
    blocked = _enforce_rate_limit(request)
    if blocked is not None:
        return blocked

    try:
        user, token, exp = authenticate_dashboard_user(body.email, body.password, settings)
        return DashboardLoginResponse(
            authenticated=True,
            email=user.email,
            role=user.role,
            name=user.name,
            employee_id=user.employee_id,
            token=token,
            expires_at=exp,
        )
    except AuthServiceError as exc:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/api/auth/verify", response_model=DashboardVerifyResponse)
async def dashboard_verify(
    authorization: Optional[str] = Header(default=None),
) -> DashboardVerifyResponse | JSONResponse:
    user = verify_dashboard_token(_extract_bearer(authorization), settings)
    if not user:
        return JSONResponse(status_code=401, content={"detail": "Session expired or invalid."})
    return DashboardVerifyResponse(
        authenticated=True,
        email=user.email,
        role=user.role,
        name=user.name,
        employee_id=user.employee_id,
    )


@app.post("/api/search/parse", response_model=ParsedSearchResponse)
async def parse_search(
    request: Request,
    body: ParseSearchRequest,
    authorization: Optional[str] = Header(default=None),
) -> ParsedSearchResponse | JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only administrators can discover and add new businesses."
    )
    if denied is not None:
        return denied

    blocked = _enforce_rate_limit(request)
    if blocked is not None:
        return blocked

    try:
        return await parse_search_query_with_gemini(body.query, settings)
    except GeminiServiceError as exc:
        logger.warning("Gemini search parse failed with status %s", exc.status_code)
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.post("/api/search/discover", response_model=DiscoverSearchResponse)
async def discover_businesses(
    request: Request,
    body: DiscoverSearchRequest,
    authorization: Optional[str] = Header(default=None),
) -> DiscoverSearchResponse | JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only administrators can discover and add new businesses."
    )
    if denied is not None:
        return denied

    blocked = _enforce_rate_limit(request)
    if blocked is not None:
        return blocked

    try:
        return await discover_businesses_with_maps_grounding(body, settings)
    except GeminiServiceError as exc:
        logger.warning("Gemini Maps discovery failed with status %s", exc.status_code)
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.post("/api/places/search", response_model=PlacesSearchResponse)
async def search_places(
    request: Request,
    body: PlacesSearchRequest,
    authorization: Optional[str] = Header(default=None),
) -> PlacesSearchResponse | JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only administrators can search and import new businesses."
    )
    if denied is not None:
        return denied

    blocked = _enforce_rate_limit(request)
    if blocked is not None:
        return blocked

    try:
        return await search_businesses_with_places_api(body, settings)
    except PlacesServiceError as exc:
        logger.warning("Google Places search failed with status %s", exc.status_code)
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.post("/api/pdf/extract", response_model=PdfExtractionResponse)
async def extract_pdf_leads(
    request: Request,
    file: UploadFile = File(...),
    authorization: Optional[str] = Header(default=None),
) -> PdfExtractionResponse | JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only the administrator can upload and extract PDFs."
    )
    if denied is not None:
        return denied

    blocked = _enforce_rate_limit(request)
    if blocked is not None:
        return blocked

    raw_name = (file.filename or "uploaded.pdf").strip()
    safe_name = raw_name.split("/")[-1].split("\\")[-1] or "uploaded.pdf"
    if not safe_name.lower().endswith(".pdf"):
        return JSONResponse(
            status_code=400,
            content={"detail": "Only .pdf files are supported for lead extraction."},
        )

    try:
        pdf_bytes = await file.read()
        upload_pdf_to_storage(safe_name, pdf_bytes)
        return await extract_businesses_from_pdf_with_gemini(pdf_bytes, safe_name, settings)
    except GeminiServiceError as exc:
        logger.warning("PDF extraction failed with status %s", exc.status_code)
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/api/workspace/state")
async def workspace_state(
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    user, denied = _require_authenticated_user(authorization)
    if denied is not None:
        return denied
    assert user is not None
    return JSONResponse(content=get_workspace_state(user.role, user.employee_id))


@app.post("/api/workspace/leads")
async def workspace_create_lead(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only the administrator can create new business leads."
    )
    if denied is not None:
        return denied
    return JSONResponse(content=create_discovered_lead(payload))


@app.post("/api/workspace/leads/assign")
async def workspace_assign_leads(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only the administrator can assign leads to employees."
    )
    if denied is not None:
        return denied
    lead_ids = payload.get("leadIds") or []
    employee_id = payload.get("employeeId")
    return JSONResponse(content=assign_leads_to_employee(lead_ids, employee_id))


@app.patch("/api/workspace/leads/{lead_id}")
async def workspace_update_lead(
    lead_id: str,
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    user, denied = _require_authenticated_user(authorization)
    if denied is not None:
        return denied
    assert user is not None
    updated = db_update_lead(
        lead_id,
        payload,
        role=user.role,
        employee_id=user.employee_id,
        actor_name=user.name,
    )
    if updated is None:
        return JSONResponse(status_code=404, content={"detail": "Lead not found."})
    return JSONResponse(content={"lead": updated})


@app.delete("/api/workspace/leads/{lead_id}")
async def workspace_delete_lead(
    lead_id: str,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only the administrator can delete business leads."
    )
    if denied is not None:
        return denied
    if not db_delete_lead(lead_id):
        return JSONResponse(status_code=404, content={"detail": "Lead not found."})
    return JSONResponse(content={"deleted": True})


@app.post("/api/workspace/pdf-imports")
async def workspace_import_pdf_batch(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only the administrator can upload or import PDFs."
    )
    if denied is not None:
        return denied
    return JSONResponse(content=import_pdf_batch(payload))


@app.delete("/api/workspace/pdf-imports/{import_id}")
async def workspace_delete_pdf_import(
    import_id: str,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _, denied = _require_admin_user(
        authorization, detail="Only the administrator can delete PDF import history."
    )
    if denied is not None:
        return denied
    if not db_delete_pdf_import(import_id):
        return JSONResponse(status_code=404, content={"detail": "Import record not found."})
    return JSONResponse(content={"deleted": True})


@app.post("/api/workspace/outreach")
async def workspace_create_outreach(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    user, denied = _require_authenticated_user(authorization)
    if denied is not None:
        return denied
    assert user is not None
    created = create_outreach_activity(
        payload,
        role=user.role,
        employee_id=user.employee_id,
        actor_name=user.name,
    )
    if created is None:
        return JSONResponse(status_code=404, content={"detail": "Lead not found."})
    return JSONResponse(content=created)


@app.post("/api/workspace/followups")
async def workspace_create_followup(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    user, denied = _require_authenticated_user(authorization)
    if denied is not None:
        return denied
    assert user is not None
    created = create_followup(
        payload,
        role=user.role,
        employee_id=user.employee_id,
        actor_name=user.name,
    )
    if created is None:
        return JSONResponse(
            status_code=400, content={"detail": "Valid leadId and followUpDate required."}
        )
    return JSONResponse(content={"followUp": created})


@app.patch("/api/workspace/followups/{followup_id}")
async def workspace_update_followup(
    followup_id: str,
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    user, denied = _require_authenticated_user(authorization)
    if denied is not None:
        return denied
    assert user is not None
    updated = update_followup(
        followup_id,
        payload,
        role=user.role,
        employee_id=user.employee_id,
        actor_name=user.name,
    )
    if updated is None:
        return JSONResponse(status_code=404, content={"detail": "Follow-up not found."})
    return JSONResponse(content={"followUp": updated})


@app.get("/api/workspace/employees")
async def workspace_list_employees(
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _, denied = _require_admin_user(authorization)
    if denied is not None:
        return denied
    return JSONResponse(content=list_employees())


@app.post("/api/workspace/employees")
async def workspace_create_employee(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    _, denied = _require_admin_user(authorization)
    if denied is not None:
        return denied
    created = db_create_employee(payload, settings.dashboard_auth_email)
    sync_auth_user(
        created["email"],
        created["name"],
        role="employee",
        password=str(payload.get("password") or "") or None,
    )
    return JSONResponse(status_code=201, content={"employee": created})


@app.get("/api/workspace/employees/{employee_id}/details")
async def workspace_employee_details(
    employee_id: str,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _, denied = _require_admin_user(authorization)
    if denied is not None:
        return denied
    details = get_employee_details(employee_id)
    if details is None:
        return JSONResponse(status_code=404, content={"detail": "Employee profile not found."})
    return JSONResponse(content=details)


@app.patch("/api/workspace/employees/{employee_id}")
async def workspace_update_employee(
    employee_id: str,
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    _, denied = _require_admin_user(authorization)
    if denied is not None:
        return denied
    updated = db_update_employee(employee_id, payload, settings.dashboard_auth_email)
    sync_auth_user(
        updated["email"],
        updated["name"],
        role="employee",
        password=str(payload.get("password") or "") or None,
    )
    return JSONResponse(content={"employee": updated})


@app.delete("/api/workspace/employees/{employee_id}")
async def workspace_delete_employee(
    employee_id: str,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    _, denied = _require_admin_user(authorization)
    if denied is not None:
        return denied
    emp_email = None
    emp_details = get_employee_details(employee_id)
    if emp_details and emp_details.get("employee"):
        emp_email = emp_details["employee"].get("email")
    if not db_delete_employee(employee_id):
        return JSONResponse(status_code=404, content={"detail": "Employee profile not found."})
    if emp_email:
        delete_auth_user_by_email(emp_email)
    return JSONResponse(content={"deleted": True})
