import logging
from typing import Any, Optional
from fastapi import Body, FastAPI, File, Header, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .auth_service import (
    AuthServiceError,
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
    create_discovered_lead,
    create_followup,
    create_outreach_activity,
    delete_lead as db_delete_lead,
    delete_pdf_import as db_delete_pdf_import,
    get_workspace_state,
    import_pdf_batch,
    init_workspace_db,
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


def _require_workspace_auth(authorization: Optional[str]) -> Optional[JSONResponse]:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if not verify_dashboard_token(token, settings):
        return JSONResponse(status_code=401, content={"detail": "Unauthorized workspace session."})
    return None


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
        email, token, exp = authenticate_dashboard_user(body.email, body.password, settings)
        return DashboardLoginResponse(
            authenticated=True,
            email=email,
            token=token,
            expires_at=exp,
        )
    except AuthServiceError as exc:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/api/auth/verify", response_model=DashboardVerifyResponse)
async def dashboard_verify(
    authorization: Optional[str] = Header(default=None),
) -> DashboardVerifyResponse | JSONResponse:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    verified_email = verify_dashboard_token(token, settings)
    if not verified_email:
        return JSONResponse(status_code=401, content={"detail": "Session expired or invalid."})
    return DashboardVerifyResponse(authenticated=True, email=verified_email)


@app.post("/api/search/parse", response_model=ParsedSearchResponse)
async def parse_search(request: Request, body: ParseSearchRequest) -> ParsedSearchResponse | JSONResponse:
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
    request: Request, body: DiscoverSearchRequest
) -> DiscoverSearchResponse | JSONResponse:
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
    request: Request, body: PlacesSearchRequest
) -> PlacesSearchResponse | JSONResponse:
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
    request: Request, file: UploadFile = File(...)
) -> PdfExtractionResponse | JSONResponse:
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
        return await extract_businesses_from_pdf_with_gemini(pdf_bytes, safe_name, settings)
    except GeminiServiceError as exc:
        logger.warning("PDF extraction failed with status %s", exc.status_code)
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/api/workspace/state")
async def workspace_state(authorization: Optional[str] = Header(default=None)) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    return JSONResponse(content=get_workspace_state())


@app.post("/api/workspace/leads")
async def workspace_create_lead(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    return JSONResponse(content=create_discovered_lead(payload))


@app.patch("/api/workspace/leads/{lead_id}")
async def workspace_update_lead(
    lead_id: str,
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    updated = db_update_lead(lead_id, payload)
    if updated is None:
        return JSONResponse(status_code=404, content={"detail": "Lead not found."})
    return JSONResponse(content={"lead": updated})


@app.delete("/api/workspace/leads/{lead_id}")
async def workspace_delete_lead(
    lead_id: str,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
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
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    return JSONResponse(content=import_pdf_batch(payload))


@app.delete("/api/workspace/pdf-imports/{import_id}")
async def workspace_delete_pdf_import(
    import_id: str,
    authorization: Optional[str] = Header(default=None),
) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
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
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    created = create_outreach_activity(payload)
    if created is None:
        return JSONResponse(status_code=404, content={"detail": "Lead not found."})
    return JSONResponse(content=created)


@app.post("/api/workspace/followups")
async def workspace_create_followup(
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    created = create_followup(payload)
    if created is None:
        return JSONResponse(status_code=400, content={"detail": "Valid leadId and followUpDate required."})
    return JSONResponse(content={"followUp": created})


@app.patch("/api/workspace/followups/{followup_id}")
async def workspace_update_followup(
    followup_id: str,
    authorization: Optional[str] = Header(default=None),
    payload: dict[str, Any] = Body(...),
) -> JSONResponse:
    denied = _require_workspace_auth(authorization)
    if denied is not None:
        return denied
    updated = update_followup(followup_id, payload)
    if updated is None:
        return JSONResponse(status_code=404, content={"detail": "Follow-up not found."})
    return JSONResponse(content={"followUp": updated})
