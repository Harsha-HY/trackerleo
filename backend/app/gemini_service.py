import asyncio
import json
import threading
from typing import Optional
from google import genai
from google.genai import types
from pydantic import ValidationError

from .config import Settings
from .schemas import (
    DiscoverSearchRequest,
    DiscoverSearchResponse,
    GeminiParsedPayload,
    GoogleMapsPlaceCitation,
    ParsedSearchResponse,
)

SYSTEM_INSTRUCTION = """You are the search-intent parser for LeoAxis Smart Lead Generation.
Your ONLY task is to interpret a user's natural-language business search query and return structured JSON matching the schema.

Strict rules:
1. NEVER invent or generate business names, phone numbers, addresses, emails, websites, ratings, or counts of discovered businesses.
2. Extract:
   - business_category: specific type/industry of business (e.g. "salons", "restaurants", "hospitals", "educational institutions", "real estate agencies"). Set to null if missing or too vague (like "businesses" or "places").
   - location: target city, locality, or region (e.g. "Mysuru", "Bengaluru", "Mandya"). Set to null if no location is provided.
   - requested_count: integer only if the user explicitly asked for a number (e.g. 100, 50); otherwise null.
   - website_filter:
       * "no_website" if user asks for businesses without websites / no website
       * "has_website" if user asks for businesses with websites / having a website
       * "any" if user explicitly asks for all regardless of website
       * "unknown" if website preference was not mentioned
   - additional_constraints: short list of extra qualifiers such as proximity ("near Mysuru") or sub-type if present; otherwise [].
   - confidence_score: 0.0 to 1.0 reflecting clarity and completeness of category + location.
   - clarification_required: true if business_category is null/vague OR location is null/ambiguous; otherwise false.
   - clarification_question: concise, helpful question asking for the missing/ambiguous detail when clarification_required is true; null when false.
"""


class GeminiServiceError(Exception):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _post_validate_parsed(
    original_query: str, parsed: GeminiParsedPayload
) -> ParsedSearchResponse:
    category = parsed.business_category.strip() if parsed.business_category else None
    location = parsed.location.strip() if parsed.location else None

    vague_categories = {"business", "businesses", "company", "companies", "places", "leads"}
    is_vague_category = category is None or category.lower() in vague_categories
    is_missing_location = location is None or len(location) < 2

    clarification_required = parsed.clarification_required
    clarification_question = (
        parsed.clarification_question.strip() if parsed.clarification_question else None
    )
    confidence = float(parsed.confidence_score)

    if is_vague_category or is_missing_location:
        clarification_required = True
        confidence = min(confidence, 0.65)
        if not clarification_question:
            if is_vague_category and is_missing_location:
                clarification_question = (
                    "Which type of business (for example, salons or restaurants) and which city or location would you like to search?"
                )
            elif is_missing_location:
                clarification_question = (
                    f"Which city or location would you like to search for {category}?"
                )
            else:
                clarification_question = (
                    f"What specific type of business are you looking for in {location}?"
                )
    elif not clarification_required:
        clarification_question = None

    return ParsedSearchResponse(
        original_query=original_query,
        business_category=category,
        location=location,
        requested_count=parsed.requested_count,
        website_filter=parsed.website_filter,
        additional_constraints=[c.strip() for c in parsed.additional_constraints if c and c.strip()],
        confidence_score=round(max(0.0, min(1.0, confidence)), 2),
        clarification_required=clarification_required,
        clarification_question=clarification_question,
    )


def _candidate_models(settings: Settings) -> list[str]:
    ordered = [settings.gemini_model, *settings.gemini_fallback_models]
    seen: set[str] = set()
    unique: list[str] = []
    for model in ordered:
        if model and model not in seen:
            seen.add(model)
            unique.append(model)
    return unique


def _is_retryable_model_error(exc: Exception) -> bool:
    text = str(exc).lower()
    return any(
        token in text
        for token in (
            "503",
            "504",
            "502",
            "service_unavailable",
            "gateway",
            "deadline",
            "high demand",
            "overloaded",
            "unavailable",
            "429",
            "too_many_requests",
            "quota",
            "timeout",
            "timed out",
            "404",
            "not_found",
        )
    )


_KEY_LOCK = threading.Lock()
_KEY_CURSOR = 0


def _rotated_keys(settings: Settings) -> list[str]:
    keys = list(getattr(settings, "gemini_api_keys", []) or [])
    if not keys and settings.gemini_api_key:
        keys = [settings.gemini_api_key]
    if len(keys) <= 1:
        return keys
    global _KEY_CURSOR
    with _KEY_LOCK:
        start = _KEY_CURSOR % len(keys)
        _KEY_CURSOR += 1
    return keys[start:] + keys[:start]


def _create_client(api_key: str, timeout_ms: int) -> genai.Client:
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=timeout_ms,
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )


def _run_with_model_fallback(settings: Settings, call_fn):
    models = _candidate_models(settings)
    keys = _rotated_keys(settings)
    if not keys:
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured on the backend server.",
            status_code=503,
        )

    per_attempt_ms = max(
        10000,
        min(int(settings.gemini_timeout_seconds * 1000), 25000),
    )

    # Pair-rotate across both API keys and models so every retry escapes both
    # per-key RPM limits (429) and per-model demand spikes (503).
    attempt_pairs: list[tuple[str, str]] = []
    max_attempts = max(len(keys), len(models)) + min(len(keys), 4)
    max_attempts = min(max_attempts, max(len(keys) * len(models), 1), 12)
    for step in range(max_attempts):
        k = keys[step % len(keys)]
        m = models[(step // len(keys) if step < len(keys) else step) % len(models)]
        if (k, m) not in attempt_pairs:
            attempt_pairs.append((k, m))

    # On the primary key rotation pass, advance model on every failure step so 503s recover fast
    if len(keys) > 1 and len(models) > 1:
        attempt_pairs = []
        for step in range(min(len(keys) * 2, 12)):
            k = keys[step % len(keys)]
            m = models[step % len(models)]
            if (k, m) not in attempt_pairs:
                attempt_pairs.append((k, m))

    clients_by_key: dict[str, genai.Client] = {}
    last_exc: Optional[Exception] = None
    for idx, (api_key, model_name) in enumerate(attempt_pairs):
        client = clients_by_key.get(api_key)
        if client is None:
            client = _create_client(api_key, per_attempt_ms)
            clients_by_key[api_key] = client
        try:
            return model_name, call_fn(client, model_name)
        except Exception as exc:
            last_exc = exc
            if idx < len(attempt_pairs) - 1 and _is_retryable_model_error(exc):
                continue
            raise

    if last_exc is not None:
        raise last_exc
    raise GeminiServiceError(
        "Unable to reach Gemini models right now. Please try again shortly.",
        status_code=503,
    )


def _call_gemini_sync(query: str, settings: Settings) -> ParsedSearchResponse:
    _, interaction = _run_with_model_fallback(
        settings,
        lambda client, model_name: client.interactions.create(
            model=model_name,
            system_instruction=SYSTEM_INSTRUCTION,
            input=f"Parse this business lead search request:\n{query}",
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": GeminiParsedPayload.model_json_schema(),
            },
            store=False,
        ),
    )

    if interaction is None:
        raise GeminiServiceError(
            "Unable to reach Gemini models right now. Please try again shortly.",
            status_code=503,
        )

    raw_text: Optional[str] = getattr(interaction, "output_text", None)
    if not raw_text or not raw_text.strip():
        raise GeminiServiceError(
            "Gemini returned an empty response while parsing your search.", status_code=502
        )

    try:
        payload = GeminiParsedPayload.model_validate_json(raw_text)
    except (ValidationError, json.JSONDecodeError) as exc:
        raise GeminiServiceError(
            "Gemini response did not match the expected search schema.", status_code=502
        ) from exc

    return _post_validate_parsed(query, payload)


def _map_gemini_exception(exc: Exception, *, is_grounding: bool = False) -> GeminiServiceError:
    # Never leak API keys or raw internal traces to clients
    err_text = str(exc).lower()
    if "api key" in err_text or "permission" in err_text or "401" in err_text or "403" in err_text:
        if is_grounding:
            return GeminiServiceError(
                "Google Maps Grounding permission denied (HTTP 403/401). Verify your Gemini API key permissions and Google Cloud project setup.",
                status_code=403,
            )
        return GeminiServiceError(
            "Gemini API authentication failed on the backend. Verify server GEMINI_API_KEY.",
            status_code=502,
        )
    if "503" in err_text or "unavailable" in err_text or "high demand" in err_text:
        return GeminiServiceError(
            "Gemini API is temporarily experiencing high demand. Please try again shortly.",
            status_code=503,
        )
    if "quota" in err_text or "429" in err_text or "rate" in err_text or "too_many_requests" in err_text or "billing" in err_text:
        if is_grounding:
            return GeminiServiceError(
                "Google Maps Grounding quota/billing error (HTTP 429): Your current Gemini API key has no active quota for Grounding with Google Maps (check your plan and billing at ai.dev/rate-limit). Natural-language query parsing still works, and real Maps discovery will work once billing/quota is enabled.",
                status_code=429,
            )
        return GeminiServiceError(
            "Gemini API rate limit reached. Please retry shortly.",
            status_code=429,
        )
    if is_grounding:
        return GeminiServiceError(
            "Google Maps Grounding search failed on the Gemini API right now.",
            status_code=502,
        )
    return GeminiServiceError(
        "Unable to interpret search query with Gemini right now.",
        status_code=502,
    )


async def parse_search_query_with_gemini(
    query: str, settings: Settings
) -> ParsedSearchResponse:
    if not settings.is_gemini_configured:
        raise GeminiServiceError(
            "Gemini API is not configured on the backend server.", status_code=503
        )

    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_call_gemini_sync, query, settings),
            timeout=settings.gemini_timeout_seconds,
        )
    except asyncio.TimeoutError as exc:
        raise GeminiServiceError(
            "Gemini API request timed out. Please try again.", status_code=504
        ) from exc
    except GeminiServiceError:
        raise
    except Exception as exc:
        raise _map_gemini_exception(exc, is_grounding=False) from exc


DISCOVERY_SYSTEM_INSTRUCTION = """You are the business discovery assistant for LeoAxis Smart Lead Generation.
Use ONLY the Google Maps tool to look up real businesses matching the user's criteria.
Strict rules:
1. NEVER invent, guess, or fabricate business names, addresses, phone numbers, websites, or ratings.
2. Only list businesses actually returned by Google Maps grounding.
3. For each business, include only verified facts from Google Maps (name, general area/address, website note if known, and brief relevance).
4. If Google Maps returns fewer results than requested, report only the verified matches returned."""


def _build_discovery_prompt(req: DiscoverSearchRequest) -> str:
    count = min(req.requested_count or 10, 20)
    website_clause = {
        "no_website": "Focus on identifying businesses and note whether a website is listed on Google Maps.",
        "has_website": "Focus on businesses with an active website listing on Google Maps.",
        "any": "Include matching businesses regardless of website status.",
        "unknown": "List verified matching businesses from Google Maps.",
    }[req.website_filter]
    constraints_clause = (
        f" Additional constraints: {', '.join(req.additional_constraints)}."
        if req.additional_constraints
        else ""
    )
    return (
        f"Find up to {count} real {req.business_category} in {req.location} using Google Maps."
        f"{constraints_clause} {website_clause}"
    )


def _extract_grounding_citations(interaction) -> tuple[list[str], list[GoogleMapsPlaceCitation], str]:
    search_queries: list[str] = []
    citations: list[GoogleMapsPlaceCitation] = []
    seen_keys: set[tuple[str, str]] = set()
    text_parts: list[str] = []

    for step in getattr(interaction, "steps", None) or []:
        step_type = getattr(step, "type", None)
        if step_type == "google_maps_call":
            args = getattr(step, "arguments", None)
            queries = getattr(args, "queries", None) if args else None
            if isinstance(queries, list):
                for q in queries:
                    if isinstance(q, str) and q.strip() and q.strip() not in search_queries:
                        search_queries.append(q.strip())
        elif step_type == "model_output":
            for block in getattr(step, "content", None) or []:
                if getattr(block, "type", None) == "text":
                    block_text = getattr(block, "text", None)
                    if block_text:
                        text_parts.append(block_text)
                    for ann in getattr(block, "annotations", None) or []:
                        if getattr(ann, "type", None) == "place_citation":
                            name = (getattr(ann, "name", None) or "").strip()
                            url = getattr(ann, "url", None)
                            place_id = getattr(ann, "place_id", None)
                            raw_snippets = getattr(ann, "review_snippets", None) or []
                            snippets = [
                                str(s).strip() for s in raw_snippets if s and str(s).strip()
                            ]
                            if not name and not url:
                                continue
                            dedupe_key = (place_id or name.lower(), url or "")
                            if dedupe_key in seen_keys:
                                continue
                            seen_keys.add(dedupe_key)
                            citations.append(
                                GoogleMapsPlaceCitation(
                                    name=name or "Google Maps Place",
                                    url=url,
                                    place_id=place_id,
                                    review_snippets=snippets,
                                )
                            )

    summary_text = (getattr(interaction, "output_text", None) or "\n".join(text_parts)).strip()
    return search_queries, citations, summary_text


def _call_maps_discovery_sync(
    req: DiscoverSearchRequest, settings: Settings
) -> DiscoverSearchResponse:
    prompt = _build_discovery_prompt(req)
    model_used, interaction = _run_with_model_fallback(
        settings,
        lambda client, model_name: client.interactions.create(
            model=model_name,
            system_instruction=DISCOVERY_SYSTEM_INSTRUCTION,
            input=prompt,
            tools=[{"type": "google_maps"}],
            store=False,
        ),
    )
    if interaction is None:
        raise GeminiServiceError(
            "Unable to complete Google Maps Grounding request right now.",
            status_code=503,
        )

    search_queries, citations, summary_text = _extract_grounding_citations(interaction)
    if not summary_text and not citations:
        raise GeminiServiceError(
            "Gemini returned no grounded Google Maps results for this search.",
            status_code=502,
        )

    return DiscoverSearchResponse(
        grounded=True,
        model_used=model_used,
        query_executed=prompt,
        summary_text=summary_text,
        search_queries=search_queries,
        places=citations,
    )


async def discover_businesses_with_maps_grounding(
    req: DiscoverSearchRequest, settings: Settings
) -> DiscoverSearchResponse:
    if not settings.is_gemini_configured:
        raise GeminiServiceError(
            "Gemini API is not configured on the backend server.", status_code=503
        )

    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_call_maps_discovery_sync, req, settings),
            timeout=settings.gemini_timeout_seconds,
        )
    except asyncio.TimeoutError as exc:
        raise GeminiServiceError(
            "Google Maps Grounding request timed out. Please try again.", status_code=504
        ) from exc
    except GeminiServiceError:
        raise
    except Exception as exc:
        raise _map_gemini_exception(exc, is_grounding=True) from exc
