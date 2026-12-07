import asyncio
from datetime import datetime, timezone
import re
import socket
from typing import Any, Optional
from urllib.parse import quote, urlparse
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
import urllib3.util.connection as urllib3_cn

from .config import Settings
from .schemas import (
    DiscoveredPlaceBusiness,
    PlacesSearchCounts,
    PlacesSearchRequest,
    PlacesSearchResponse,
    WebsiteVerificationStatus,
)

# Official Google Places API (New) Text Search endpoint
# Docs: https://developers.google.com/maps/documentation/places/web-service/text-search
PLACES_SEARCH_TEXT_URL = "https://places.googleapis.com/v1/places:searchText"
GEOAPIFY_GEOCODE_URL = "https://api.geoapify.com/v1/geocode/search"
GEOAPIFY_PLACES_URL = "https://api.geoapify.com/v2/places"
TOMTOM_POI_SEARCH_URL = "https://api.tomtom.com/search/2/poiSearch"

# Strict minimal FieldMask (no spaces) requesting only fields used by LeoAxis UI
PLACES_FIELD_MASK = ",".join(
    [
        "places.id",
        "places.displayName",
        "places.primaryTypeDisplayName",
        "places.primaryType",
        "places.formattedAddress",
        "places.nationalPhoneNumber",
        "places.internationalPhoneNumber",
        "places.websiteUri",
        "places.googleMapsUri",
        "places.rating",
        "places.userRatingCount",
        "nextPageToken",
    ]
)

_WEBSITE_PHRASE_RE = re.compile(
    r"\b(no|without|with|has|have|having)\s+(a\s+)?websites?\b", re.IGNORECASE
)

# Force IPv4 for urllib3 connections in this service to avoid Windows dual-stack IPv6 stalls
urllib3_cn.allowed_gai_family = lambda: socket.AF_INET


def _create_http_session() -> requests.Session:
    session = requests.Session()
    retry = Retry(
        total=2,
        connect=2,
        read=1,
        backoff_factor=0.3,
        status_forcelist=(502, 503, 504),
        allowed_methods=("GET", "POST"),
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    return session


class PlacesServiceError(Exception):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _is_valid_http_url(url: Optional[str]) -> bool:
    if not url or not url.strip():
        return False
    parsed = urlparse(url.strip())
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def _normalize_url(url: Optional[str]) -> Optional[str]:
    if not url or not url.strip():
        return None
    candidate = url.strip()
    if "://" not in candidate and "." in candidate and " " not in candidate:
        candidate = f"https://{candidate}"
    return candidate if _is_valid_http_url(candidate) else None


def _classify_website(
    website_uri: Optional[str], source_label: str = "Google Places API (New)"
) -> tuple[Optional[str], WebsiteVerificationStatus, bool, str]:
    normalized = _normalize_url(website_uri)
    if normalized:
        return (
            normalized,
            "Has Website",
            True,
            f"Verified website URL returned by {source_label}.",
        )
    return (
        None,
        "Unknown",
        False,
        f"No website URL returned by {source_label}; classified as Unknown rather than guessing No Website.",
    )


def _build_places_text_query(req: PlacesSearchRequest) -> str:
    extra = [
        c.strip()
        for c in req.additional_constraints
        if c and c.strip() and not _WEBSITE_PHRASE_RE.search(c)
    ]
    base = f"{req.business_category.strip()} in {req.location.strip()}"
    if extra:
        return f"{base} {' '.join(extra)}"
    return base


def _map_places_error_response(response: requests.Response, provider_name: str) -> PlacesServiceError:
    status = response.status_code
    api_msg = ""
    try:
        payload = response.json()
        err = payload.get("error") if isinstance(payload, dict) else None
        if isinstance(err, dict):
            api_msg = str(err.get("message") or "").strip()
        elif isinstance(payload, dict) and payload.get("message"):
            api_msg = str(payload.get("message") or "").strip()
    except ValueError:
        api_msg = ""

    lower_msg = api_msg.lower()
    if status in (401, 403):
        return PlacesServiceError(
            f"{provider_name} denied access (HTTP {status}). Verify your backend API key and project permissions.",
            status_code=403,
        )
    if status == 429 or "quota" in lower_msg or "rate" in lower_msg or "billing" in lower_msg:
        return PlacesServiceError(
            f"{provider_name} quota or rate limit exceeded (HTTP 429). Please retry later or check your plan.",
            status_code=429,
        )
    if status == 400:
        detail = api_msg if api_msg else f"Invalid request sent to {provider_name}."
        return PlacesServiceError(f"{provider_name} rejected request: {detail}", status_code=400)
    return PlacesServiceError(
        f"{provider_name} returned HTTP {status}. Please try again shortly.",
        status_code=502,
    )


def _finalize_places_response(
    req: PlacesSearchRequest,
    text_query: str,
    deduped_by_id: dict[str, DiscoveredPlaceBusiness],
    raw_fetched_count: int,
    pages_fetched: int,
    has_more_pages: bool,
    provider_label: str,
    max_per_query_hint: str,
) -> PlacesSearchResponse:
    all_places = list(deduped_by_id.values())
    has_website_count = sum(1 for p in all_places if p.website_status == "Has Website")
    no_website_count = sum(1 for p in all_places if p.website_status == "No Website")
    unknown_website_count = sum(1 for p in all_places if p.website_status == "Unknown")

    if req.website_filter == "has_website":
        filtered = [p for p in all_places if p.website_status == "Has Website"]
    elif req.website_filter == "no_website":
        filtered = [p for p in all_places if p.website_status != "Has Website"]
    else:
        filtered = all_places

    if req.requested_count is not None:
        filtered = filtered[: req.requested_count]

    notice_parts = [
        f"{provider_label} returned {len(all_places)} unique businesses across {pages_fetched} page(s) ({has_website_count} with verified websites, {no_website_count} verified no-website, {unknown_website_count} Unknown)."
    ]
    if req.website_filter == "no_website":
        notice_parts.append(
            f"Businesses without a website URL in {provider_label} are shown as 'Unknown' rather than automatically marked 'No Website'."
        )
    if req.requested_count is not None and len(filtered) < req.requested_count:
        notice_parts.append(
            f"Showing {len(filtered)} matching results out of {req.requested_count} requested ({max_per_query_hint})."
        )

    return PlacesSearchResponse(
        query_executed=text_query,
        website_filter_applied=req.website_filter,
        counts=PlacesSearchCounts(
            requested_count=req.requested_count,
            raw_fetched_count=raw_fetched_count,
            deduplicated_count=len(all_places),
            returned_after_filter_count=len(filtered),
            has_website_count=has_website_count,
            no_website_count=no_website_count,
            unknown_website_count=unknown_website_count,
            pages_fetched=pages_fetched,
            has_more_pages_available=has_more_pages,
        ),
        businesses=filtered,
        summary_notice=" ".join(notice_parts),
    )


def _parse_google_place_record(
    raw: dict[str, Any], fallback_category: str, fallback_location: str, retrieved_at: str
) -> Optional[DiscoveredPlaceBusiness]:
    place_id = str(raw.get("id") or "").strip()
    display_name_obj = raw.get("displayName")
    business_name = (
        str(display_name_obj.get("text") or "").strip()
        if isinstance(display_name_obj, dict)
        else ""
    )
    if not place_id or not business_name:
        return None

    type_display_obj = raw.get("primaryTypeDisplayName")
    category_text = (
        str(type_display_obj.get("text") or "").strip()
        if isinstance(type_display_obj, dict)
        else ""
    ) or fallback_category.strip()

    formatted_address = str(raw.get("formattedAddress") or "").strip() or None
    phone = (
        str(raw.get("internationalPhoneNumber") or "").strip()
        or str(raw.get("nationalPhoneNumber") or "").strip()
        or None
    )
    google_maps_url = str(raw.get("googleMapsUri") or "").strip() or None
    if google_maps_url and not _is_valid_http_url(google_maps_url):
        google_maps_url = None

    raw_rating = raw.get("rating")
    rating: Optional[float] = round(float(raw_rating), 1) if isinstance(raw_rating, (int, float)) else None
    raw_reviews = raw.get("userRatingCount")
    review_count: Optional[int] = int(raw_reviews) if isinstance(raw_reviews, int) else None

    website_url, website_status, website_verified, website_note = _classify_website(
        raw.get("websiteUri"), "Google Places API (New)"
    )

    return DiscoveredPlaceBusiness(
        place_id=place_id,
        business_name=business_name,
        category=category_text,
        formatted_address=formatted_address,
        city=fallback_location.strip(),
        phone=phone,
        website_url=website_url,
        google_maps_url=google_maps_url,
        rating=rating,
        review_count=review_count,
        website_status=website_status,
        website_verified=website_verified,
        website_verification_note=website_note,
        search_source="Google Places API (New)",
        retrieved_at=retrieved_at,
    )


def _search_google_places_sync(req: PlacesSearchRequest, settings: Settings) -> PlacesSearchResponse:
    text_query = _build_places_text_query(req)
    target_total = min(req.requested_count or 30, settings.places_max_pages * 20)
    retrieved_at = datetime.now(timezone.utc).isoformat()

    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": settings.google_maps_api_key,
        "X-Goog-FieldMask": PLACES_FIELD_MASK,
    }

    raw_fetched_count = 0
    deduped_by_id: dict[str, DiscoveredPlaceBusiness] = {}
    pages_fetched = 0
    page_token: Optional[str] = None
    has_more_pages = False

    while pages_fetched < settings.places_max_pages:
        payload: dict[str, Any] = {"textQuery": text_query, "pageSize": 20, "languageCode": "en"}
        if page_token:
            payload["pageToken"] = page_token

        try:
            response = requests.post(
                PLACES_SEARCH_TEXT_URL,
                headers=headers,
                json=payload,
                timeout=settings.places_timeout_seconds,
            )
        except requests.Timeout as exc:
            raise PlacesServiceError(
                "Google Places API (New) request timed out. Please try again.", status_code=504
            ) from exc
        except requests.RequestException as exc:
            raise PlacesServiceError(
                "Network error communicating with Google Places API (New).", status_code=502
            ) from exc

        if not response.ok:
            raise _map_places_error_response(response, "Google Places API (New)")

        data = response.json()
        places_raw = data.get("places") or []
        pages_fetched += 1
        raw_fetched_count += len(places_raw)

        for item in places_raw:
            if not isinstance(item, dict):
                continue
            parsed = _parse_google_place_record(item, req.business_category, req.location, retrieved_at)
            if parsed and parsed.place_id not in deduped_by_id:
                deduped_by_id[parsed.place_id] = parsed

        next_token = str(data.get("nextPageToken") or "").strip()
        has_more_pages = bool(next_token)

        matching_so_far = [
            b
            for b in deduped_by_id.values()
            if (
                req.website_filter in ("any", "unknown")
                or (req.website_filter == "has_website" and b.website_status == "Has Website")
                or (req.website_filter == "no_website" and b.website_status != "Has Website")
            )
        ]
        if not next_token or len(matching_so_far) >= target_total:
            break
        page_token = next_token

    return _finalize_places_response(
        req,
        text_query,
        deduped_by_id,
        raw_fetched_count,
        pages_fetched,
        has_more_pages,
        "Google Places API (New)",
        "Places Text Search returns up to 60 results per query across 3 pages",
    )


def _geoapify_categories_for_query(category_text: str) -> str:
    lower = category_text.lower()
    if any(k in lower for k in ("salon", "hair", "beauty", "parlour", "spa", "barber")):
        return "service.beauty.hairdresser,service.beauty,service.beauty.massage,service.beauty.spa"
    if any(k in lower for k in ("restaurant", "cafe", "bakery", "food", "dining")):
        return "catering.restaurant,catering.cafe,catering.fast_food"
    if any(k in lower for k in ("hospital", "clinic", "medical", "doctor", "dental", "pharmacy")):
        return "healthcare.hospital,healthcare.clinic_or_praxis,healthcare.dentist"
    if any(k in lower for k in ("school", "college", "university", "education", "institute", "coaching")):
        return "education.school,education.college,education.university,education"
    if any(k in lower for k in ("real estate", "property", "broker")):
        return "office.estate_agent,office"
    return "commercial,service,catering,healthcare"


def _search_geoapify_sync(req: PlacesSearchRequest, settings: Settings) -> PlacesSearchResponse:
    text_query = _build_places_text_query(req)
    retrieved_at = datetime.now(timezone.utc).isoformat()
    session = _create_http_session()
    req_timeout = (5, settings.places_timeout_seconds)

    try:
        geo_resp = session.get(
            GEOAPIFY_GEOCODE_URL,
            params={"text": req.location.strip(), "limit": 1, "apiKey": settings.geoapify_api_key},
            timeout=req_timeout,
        )
    except requests.Timeout as exc:
        raise PlacesServiceError("Geoapify location lookup timed out.", status_code=504) from exc
    except requests.RequestException as exc:
        raise PlacesServiceError("Network error communicating with Geoapify.", status_code=502) from exc

    if not geo_resp.ok:
        raise _map_places_error_response(geo_resp, "Geoapify Places API")

    geo_feats = geo_resp.json().get("features") or []
    if not geo_feats:
        raise PlacesServiceError(f"Could not locate '{req.location}' via Geoapify.", status_code=404)

    geo_props = geo_feats[0].get("properties") or {}
    lon = geo_props.get("lon")
    lat = geo_props.get("lat")
    wants_nearby = any("near" in c.lower() for c in req.additional_constraints)
    place_filter = (
        f"circle:{lon},{lat},20000"
        if wants_nearby or not geo_props.get("place_id")
        else f"place:{geo_props['place_id']}"
    )

    categories = _geoapify_categories_for_query(req.business_category)
    limit = min(max((req.requested_count or 30) * 2, 50), 100)

    try:
        places_resp = session.get(
            GEOAPIFY_PLACES_URL,
            params={
                "categories": categories,
                "filter": place_filter,
                "bias": f"proximity:{lon},{lat}",
                "limit": limit,
                "apiKey": settings.geoapify_api_key,
            },
            timeout=req_timeout,
        )
    except requests.Timeout as exc:
        raise PlacesServiceError("Geoapify Places API timed out.", status_code=504) from exc
    except requests.RequestException as exc:
        raise PlacesServiceError("Network error communicating with Geoapify Places API.", status_code=502) from exc

    if not places_resp.ok:
        raise _map_places_error_response(places_resp, "Geoapify Places API")

    features = places_resp.json().get("features") or []
    deduped_by_id: dict[str, DiscoveredPlaceBusiness] = {}
    for feat in features:
        props = feat.get("properties") or {}
        place_id = str(props.get("place_id") or "").strip()
        ds_raw = (
            props.get("datasource", {}).get("raw", {})
            if isinstance(props.get("datasource"), dict)
            else {}
        )
        name = str(props.get("name") or ds_raw.get("name") or "").strip()
        if not place_id or not name or place_id in deduped_by_id:
            continue

        contact = props.get("contact") if isinstance(props.get("contact"), dict) else {}
        phone = (
            str(
                contact.get("phone")
                or contact.get("mobile")
                or ds_raw.get("phone")
                or ds_raw.get("contact:phone")
                or ds_raw.get("mobile")
                or ""
            ).strip()
            or None
        )
        raw_site = (
            props.get("website")
            or contact.get("website")
            or ds_raw.get("website")
            or ds_raw.get("contact:website")
        )
        website_url, website_status, website_verified, website_note = _classify_website(
            raw_site, "Geoapify Places API"
        )
        p_lat = props.get("lat")
        p_lon = props.get("lon")
        maps_link = (
            f"https://www.openstreetmap.org/?mlat={p_lat}&mlon={p_lon}#map=18/{p_lat}/{p_lon}"
            if p_lat is not None and p_lon is not None
            else None
        )
        deduped_by_id[place_id] = DiscoveredPlaceBusiness(
            place_id=f"geoapify:{place_id}",
            business_name=name,
            category=req.business_category.strip(),
            formatted_address=str(props.get("formatted") or "").strip() or None,
            city=str(props.get("city") or req.location.strip()),
            phone=phone,
            website_url=website_url,
            google_maps_url=maps_link,
            rating=None,
            review_count=None,
            website_status=website_status,
            website_verified=website_verified,
            website_verification_note=website_note,
            search_source="Geoapify Places API",
            retrieved_at=retrieved_at,
        )

    return _finalize_places_response(
        req,
        text_query,
        deduped_by_id,
        len(features),
        1,
        False,
        "Geoapify Places API",
        "Geoapify Places returns mapped OpenStreetMap businesses for the target location",
    )


def _search_tomtom_sync(req: PlacesSearchRequest, settings: Settings) -> PlacesSearchResponse:
    text_query = _build_places_text_query(req)
    retrieved_at = datetime.now(timezone.utc).isoformat()
    limit = min(max(req.requested_count or 30, 20), 100)

    try:
        resp = requests.get(
            f"{TOMTOM_POI_SEARCH_URL}/{quote(text_query)}.json",
            params={"key": settings.tomtom_api_key, "limit": limit},
            timeout=settings.places_timeout_seconds,
        )
    except requests.Timeout as exc:
        raise PlacesServiceError("TomTom Search API timed out.", status_code=504) from exc
    except requests.RequestException as exc:
        raise PlacesServiceError("Network error communicating with TomTom Search API.", status_code=502) from exc

    if not resp.ok:
        raise _map_places_error_response(resp, "TomTom Search API")

    results = resp.json().get("results") or []
    deduped_by_id: dict[str, DiscoveredPlaceBusiness] = {}
    for item in results:
        pid = str(item.get("id") or "").strip()
        poi = item.get("poi") if isinstance(item.get("poi"), dict) else {}
        name = str(poi.get("name") or "").strip()
        if not pid or not name or pid in deduped_by_id:
            continue

        addr = item.get("address") if isinstance(item.get("address"), dict) else {}
        phone = str(poi.get("phone") or "").strip() or None
        website_url, website_status, website_verified, website_note = _classify_website(
            poi.get("url"), "TomTom Search API"
        )
        cats = poi.get("categories") if isinstance(poi.get("categories"), list) else []
        category_text = str(cats[0]).strip() if cats else req.business_category.strip()

        deduped_by_id[pid] = DiscoveredPlaceBusiness(
            place_id=f"tomtom:{pid}",
            business_name=name,
            category=category_text,
            formatted_address=str(addr.get("freeformAddress") or "").strip() or None,
            city=str(addr.get("municipality") or req.location.strip()),
            phone=phone,
            website_url=website_url,
            google_maps_url=None,
            rating=None,
            review_count=None,
            website_status=website_status,
            website_verified=website_verified,
            website_verification_note=website_note,
            search_source="TomTom Search API",
            retrieved_at=retrieved_at,
        )

    return _finalize_places_response(
        req,
        text_query,
        deduped_by_id,
        len(results),
        1,
        False,
        "TomTom Search API",
        "TomTom POI Search returns up to 100 businesses per query",
    )


def _search_places_sync(req: PlacesSearchRequest, settings: Settings) -> PlacesSearchResponse:
    provider = settings.active_places_provider
    if provider == "google_places":
        return _search_google_places_sync(req, settings)
    if provider == "geoapify":
        return _search_geoapify_sync(req, settings)
    if provider == "tomtom":
        return _search_tomtom_sync(req, settings)
    raise PlacesServiceError(
        "No business directory API key is configured on the backend server. Add GEOAPIFY_API_KEY (free, no credit card required at geoapify.com), TOMTOM_API_KEY (free, no credit card at developer.tomtom.com), or GOOGLE_MAPS_API_KEY to backend/.env.",
        status_code=503,
    )


async def search_businesses_with_places_api(
    req: PlacesSearchRequest, settings: Settings
) -> PlacesSearchResponse:
    if not settings.is_places_configured:
        raise PlacesServiceError(
            "No business directory API key is configured on the backend server. Add GEOAPIFY_API_KEY (free, no credit card required at geoapify.com), TOMTOM_API_KEY (free, no credit card at developer.tomtom.com), or GOOGLE_MAPS_API_KEY to backend/.env.",
            status_code=503,
        )

    total_budget = settings.places_timeout_seconds * settings.places_max_pages + 5.0
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_search_places_sync, req, settings),
            timeout=total_budget,
        )
    except asyncio.TimeoutError as exc:
        raise PlacesServiceError(
            "Business directory search timed out. Please try again.",
            status_code=504,
        ) from exc
