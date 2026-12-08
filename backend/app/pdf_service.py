import asyncio
import base64
import copy
import io
import json
import re
from typing import Optional
from urllib.parse import urlparse
import uuid
from google.genai import types
from pydantic import ValidationError
from pypdf import PdfReader, PdfWriter

from .config import Settings
from .gemini_service import (
    GeminiServiceError,
    _map_gemini_exception,
    _run_with_model_fallback,
)
from .schemas import (
    ExtractedPdfBusiness,
    GeminiPdfBatchPayload,
    PdfExtractionResponse,
    WebsiteVerificationStatus,
)

MAX_PDF_BYTES = 15 * 1024 * 1024  # 15 MB per uploaded PDF
PAGES_PER_BATCH = 3
TEXT_PAGES_PER_BATCH = 8
MAX_PDF_BATCHES = 15  # Up to 45 scanned pages or 120 text pages per document request

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")

PDF_EXTRACTION_SYSTEM_INSTRUCTION = """You are the document business-lead extractor for LeoAxis Smart Lead Generation.
Your task is to inspect the attached PDF pages (including tables, directories, text lists, and scanned images/OCR) and extract EVERY business listing accurately into structured JSON.

Strict rules:
1. NEVER invent, guess, or fabricate business names, phone numbers, emails, addresses, or websites.
2. Preserve missing fields as null.
3. Preserve phone numbers and alternate phone numbers as EXACT strings, keeping leading zeros and formatting (never coerce to integers).
4. Set website_explicitly_absent = true ONLY if the document explicitly writes "no website", "website: none", or equivalent explicit confirmation of absence. If website is simply blank or missing, set website = null and website_explicitly_absent = false.
5. Set source_page to the 1-based page number inside THIS attached PDF segment where the record appears.
6. Put extra helpful context (opening hours, GST/registration if listed, tags, notes) in additional_info, and preserve a short verbatim raw_extracted_text snippet for human review.
7. Do not output summary headers or blank table rows as businesses."""


def _clean_str(val: Optional[str]) -> Optional[str]:
    if not val:
        return None
    cleaned = " ".join(val.strip().split())
    if cleaned.lower() in {"null", "none", "n/a", "na", "-", "--"}:
        return None
    return cleaned or None


def _normalize_phone_digits(phone: Optional[str]) -> Optional[str]:
    if not phone:
        return None
    digits = re.sub(r"\D", "", phone)
    return digits if len(digits) >= 7 else None


def _validate_and_normalize_website(
    raw_site: Optional[str], explicitly_absent: bool
) -> tuple[Optional[str], WebsiteVerificationStatus, list[str]]:
    flags: list[str] = []
    cleaned = _clean_str(raw_site)
    if not cleaned:
        if explicitly_absent:
            return None, "No Website", flags
        return None, "Unknown", flags

    candidate = cleaned
    if "://" not in candidate and "." in candidate and " " not in candidate:
        candidate = f"https://{candidate}"
    parsed = urlparse(candidate)
    if parsed.scheme in {"http", "https"} and bool(parsed.netloc) and "." in parsed.netloc:
        return candidate, "Has Website", flags

    flags.append("invalid_website")
    return cleaned, "Unknown", flags


def _normalize_business_key(name: str, address_or_city: Optional[str]) -> str:
    norm_name = re.sub(r"[^a-z0-9]", "", name.lower())
    norm_loc = re.sub(r"[^a-z0-9]", "", (address_or_city or "").lower())
    return f"{norm_name}|{norm_loc}"


def _build_pdf_batch_bytes(reader: PdfReader, start_idx: int, end_idx: int) -> bytes:
    writer = PdfWriter()
    for page_idx in range(start_idx, end_idx):
        writer.add_page(reader.pages[page_idx])
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def _extract_pdf_sync(
    pdf_bytes: bytes, filename: str, settings: Settings
) -> PdfExtractionResponse:
    if not pdf_bytes or len(pdf_bytes) < 8:
        raise GeminiServiceError("Uploaded PDF file is empty.", status_code=400)
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise GeminiServiceError(
            "PDF file exceeds the 15 MB per-file limit.", status_code=400
        )
    if not pdf_bytes.lstrip()[:5].startswith(b"%PDF-"):
        raise GeminiServiceError(
            "Invalid file format: uploaded content is not a valid PDF header.",
            status_code=400,
        )

    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
        if reader.is_encrypted:
            try:
                res = reader.decrypt("")
                if not res:
                    raise GeminiServiceError(
                        "Encrypted or password-protected PDFs cannot be processed.",
                        status_code=400,
                    )
            except GeminiServiceError:
                raise
            except Exception as exc:
                raise GeminiServiceError(
                    "Encrypted or password-protected PDFs cannot be processed.",
                    status_code=400,
                ) from exc
        total_pages = len(reader.pages)
    except GeminiServiceError:
        raise
    except Exception as exc:
        raise GeminiServiceError(
            "Malformed or unreadable PDF document. Please re-export and try again.",
            status_code=400,
        ) from exc

    if total_pages <= 0:
        raise GeminiServiceError("PDF contains zero readable pages.", status_code=400)

    warnings: list[str] = []
    scanned_pages = 0
    for idx in range(total_pages):
        try:
            txt = (reader.pages[idx].extract_text() or "").strip()
            if len(txt) < 20:
                scanned_pages += 1
        except Exception:
            scanned_pages += 1

    if scanned_pages > 0:
        warnings.append(
            f"{scanned_pages} of {total_pages} page(s) have little or no embedded text; Gemini multimodal OCR will inspect page images directly."
        )

    batch_size = TEXT_PAGES_PER_BATCH if scanned_pages == 0 else PAGES_PER_BATCH
    max_processable_pages = batch_size * MAX_PDF_BATCHES
    pages_to_process = min(total_pages, max_processable_pages)
    if total_pages > max_processable_pages:
        warnings.append(
            f"PDF has {total_pages} pages; extracted the first {max_processable_pages} pages to stay within API limits."
        )

    all_extracted: list[ExtractedPdfBusiness] = []
    seen_phones: set[str] = set()
    seen_emails: set[str] = set()
    seen_name_addr: set[str] = set()
    in_pdf_duplicates = 0
    model_used = settings.gemini_model
    used_multimodal_ocr = False

    for start_idx in range(0, pages_to_process, batch_size):
        end_idx = min(pages_to_process, start_idx + batch_size)
        batch_page_texts = [
            (reader.pages[i].extract_text() or "").strip()
            for i in range(start_idx, end_idx)
        ]
        def _is_clean_text(t: str) -> bool:
            if len(t) < 40:
                return False
            bad_chars = sum(1 for ch in t if ch == "\ufffd" or (ord(ch) < 32 and ch not in "\n\r\t"))
            return (bad_chars / len(t)) < 0.05

        all_pages_text_based = all(_is_clean_text(t) for t in batch_page_texts)

        batch_bytes = _build_pdf_batch_bytes(reader, start_idx, end_idx)
        batch_b64 = base64.b64encode(batch_bytes).decode("utf-8")
        batch_prompt = (
            f"Extract all business listings from PDF '{filename}' "
            f"(original pages {start_idx + 1} to {end_idx}). "
            "Preserve phone numbers as strings with leading zeros, never fabricate missing fields, "
            "and set source_page to the 1-based page index within this attached segment."
        )

        raw_text: Optional[str] = None
        pdf_settings = copy.copy(settings)
        pdf_settings.gemini_model = "gemini-3.5-flash-lite"
        pdf_settings.gemini_fallback_models = [
            "gemini-3.6-flash",
            "gemini-3.7-flash",
            "gemini-3.8-flash",
            "gemini-3.1-flash-lite",
            "gemini-3.5-flash",
            "gemini-4-neon",
            "gemini-4-hydrogen",
        ]
        pdf_settings.gemini_timeout_seconds = 25.0

        def _make_pdf_config(model_name: str) -> types.GenerateContentConfig:
            if "lite" in model_name.lower():
                return types.GenerateContentConfig(
                    system_instruction=PDF_EXTRACTION_SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    response_schema=GeminiPdfBatchPayload,
                )
            return types.GenerateContentConfig(
                system_instruction=PDF_EXTRACTION_SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=GeminiPdfBatchPayload,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            )

        if all_pages_text_based:
            segmented_text = "\n\n".join(
                f"--- SEGMENT PAGE {idx + 1} ---\n{txt}"
                for idx, txt in enumerate(batch_page_texts)
            )
            contents_payload = [
                f"{batch_prompt}\n\nExtracted PDF text:\n{segmented_text}"
            ]
        else:
            used_multimodal_ocr = True
            contents_payload = [
                types.Part.from_bytes(data=batch_bytes, mime_type="application/pdf"),
                batch_prompt,
            ]

        try:
            used_model, gc_resp = _run_with_model_fallback(
                pdf_settings,
                lambda client, model_name, payload=contents_payload: client.models.generate_content(
                    model=model_name,
                    contents=payload,
                    config=_make_pdf_config(model_name),
                ),
            )
            model_used = used_model
            raw_text = getattr(gc_resp, "text", None)
        except Exception:
            used_multimodal_ocr = True
            used_model, interaction = _run_with_model_fallback(
                pdf_settings,
                lambda client, model_name, b64=batch_b64, pr=batch_prompt: client.interactions.create(
                    model=model_name,
                    system_instruction=PDF_EXTRACTION_SYSTEM_INSTRUCTION,
                    input=[
                        {
                            "type": "document",
                            "data": b64,
                            "mime_type": "application/pdf",
                        },
                        {"type": "text", "text": pr},
                    ],
                    response_format={
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": GeminiPdfBatchPayload.model_json_schema(),
                    },
                    store=False,
                ),
            )
            model_used = used_model
            raw_text = getattr(interaction, "output_text", None)

        if not raw_text or not raw_text.strip():
            raise GeminiServiceError(
                f"Gemini returned empty output on pages {start_idx + 1}-{end_idx}.",
                status_code=502,
            )

        try:
            parsed_batch = GeminiPdfBatchPayload.model_validate_json(raw_text)
        except (ValidationError, json.JSONDecodeError) as exc:
            raise GeminiServiceError(
                f"Gemini response did not match PDF extraction schema on pages {start_idx + 1}-{end_idx}.",
                status_code=502,
            ) from exc

        for item in parsed_batch.businesses:
            name = _clean_str(item.business_name)
            if not name:
                continue

            flags: list[str] = []
            phone = _clean_str(item.phone)
            alt_phone = _clean_str(item.alternate_phone)
            phone_digits = _normalize_phone_digits(phone)
            if phone and not phone_digits:
                flags.append("invalid_phone")

            email = _clean_str(item.email)
            if email and not _EMAIL_RE.match(email):
                flags.append("invalid_email")

            website, website_status, web_flags = _validate_and_normalize_website(
                item.website, item.website_explicitly_absent
            )
            flags.extend(web_flags)

            address = _clean_str(item.address)
            city = _clean_str(item.city)
            state = _clean_str(item.state)
            country = _clean_str(item.country)
            category = _clean_str(item.category)
            sector = _clean_str(item.sector) or category
            contact_person = _clean_str(item.contact_person)

            if not phone and not email:
                flags.append("missing_contact")
            if not address and not city:
                flags.append("missing_location")

            rel_page = item.source_page if item.source_page and item.source_page >= 1 else 1
            original_page = min(end_idx, max(start_idx + 1, start_idx + rel_page))

            # Deduplicate repeated rows inside the same PDF cleanly
            name_addr_key = _normalize_business_key(name, address or city)
            is_dup = False
            if phone_digits and phone_digits in seen_phones:
                is_dup = True
            elif email and _EMAIL_RE.match(email) and email.lower() in seen_emails:
                is_dup = True
            elif address and name_addr_key in seen_name_addr:
                is_dup = True

            if is_dup:
                in_pdf_duplicates += 1
                continue

            if phone_digits:
                seen_phones.add(phone_digits)
            if email and _EMAIL_RE.match(email):
                seen_emails.add(email.lower())
            if name_addr_key:
                seen_name_addr.add(name_addr_key)

            all_extracted.append(
                ExtractedPdfBusiness(
                    temp_id=f"pdfrec-{uuid.uuid4().hex[:10]}",
                    business_name=name,
                    contact_person=contact_person,
                    phone=phone,
                    alternate_phone=alt_phone,
                    email=email,
                    category=category,
                    sector=sector,
                    address=address,
                    city=city,
                    state=state,
                    country=country,
                    website=website,
                    website_status=website_status,
                    source_filename=filename,
                    source_page=original_page,
                    additional_info=_clean_str(item.additional_info),
                    raw_extracted_text=_clean_str(item.raw_extracted_text),
                    flags=flags,
                )
            )

    missing_info_count = sum(
        1
        for b in all_extracted
        if "missing_contact" in b.flags or "missing_location" in b.flags
    )
    suspicious_count = sum(
        1
        for b in all_extracted
        if any(f in b.flags for f in ("invalid_phone", "invalid_email", "invalid_website"))
    )

    if len(all_extracted) == 0:
        warnings.append(
            "No business directory records were detected on the analyzed PDF pages."
        )

    return PdfExtractionResponse(
        filename=filename,
        file_size=len(pdf_bytes),
        total_pages=total_pages,
        extraction_mode=(
            "gemini_multimodal_pdf" if used_multimodal_ocr else "gemini_text_pdf"
        ),
        model_used=model_used,
        total_detected=len(all_extracted) + in_pdf_duplicates,
        extracted_count=len(all_extracted),
        missing_info_count=missing_info_count,
        in_pdf_duplicate_count=in_pdf_duplicates,
        suspicious_count=suspicious_count,
        warnings=warnings,
        businesses=all_extracted,
    )


async def extract_businesses_from_pdf_with_gemini(
    pdf_bytes: bytes, filename: str, settings: Settings
) -> PdfExtractionResponse:
    if not settings.is_gemini_configured:
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured on the backend server.", status_code=503
        )

    timeout_budget = max(settings.gemini_timeout_seconds * 2.5, 55.0)
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_extract_pdf_sync, pdf_bytes, filename, settings),
            timeout=timeout_budget,
        )
    except asyncio.TimeoutError as exc:
        raise GeminiServiceError(
            "PDF extraction with Gemini timed out. Try a smaller PDF or fewer pages.",
            status_code=504,
        ) from exc
    except GeminiServiceError:
        raise
    except Exception as exc:
        raise _map_gemini_exception(exc, is_grounding=False) from exc
