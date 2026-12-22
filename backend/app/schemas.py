from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

WebsiteFilterType = Literal["no_website", "has_website", "any", "unknown"]
WebsiteVerificationStatus = Literal["Has Website", "No Website", "Unknown"]


class DashboardLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=256)


class DashboardLoginResponse(BaseModel):
    authenticated: bool
    email: str
    role: Literal["admin", "employee"] = "admin"
    name: str = "LeoAxis Admin"
    employee_id: Optional[str] = None
    token: str
    expires_at: int


class DashboardVerifyResponse(BaseModel):
    authenticated: bool
    email: str
    role: Literal["admin", "employee"] = "admin"
    name: str = "LeoAxis Admin"
    employee_id: Optional[str] = None


class ParseSearchRequest(BaseModel):
    query: str = Field(
        ...,
        min_length=3,
        max_length=500,
        description="Natural-language business search prompt.",
    )

    @field_validator("query")
    @classmethod
    def normalize_query(cls, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 3:
            raise ValueError("Search query must be at least 3 characters.")
        return cleaned


class GeminiParsedPayload(BaseModel):
    business_category: Optional[str] = Field(
        default=None,
        description="Extracted business category or sector (e.g., 'salons', 'restaurants', 'hospitals'). Null if missing or overly generic.",
    )
    location: Optional[str] = Field(
        default=None,
        description="Target city, town, district, or area (e.g., 'Mysuru', 'Bengaluru'). Null if not specified.",
    )
    requested_count: Optional[int] = Field(
        default=None,
        ge=1,
        le=500,
        description="Requested number of businesses if explicitly stated; otherwise null.",
    )
    website_filter: WebsiteFilterType = Field(
        default="unknown",
        description="Website filter preference: 'no_website', 'has_website', 'any', or 'unknown'.",
    )
    additional_constraints: List[str] = Field(
        default_factory=list,
        description="Any extra geographic or qualification constraints (e.g., 'near Mysuru', 'open now').",
    )
    confidence_score: float = Field(
        ...,
        ge=0.0,
        le=1.0,
        description="Confidence score between 0.0 and 1.0.",
    )
    clarification_required: bool = Field(
        ...,
        description="True when category or location is missing, overly generic, or ambiguous.",
    )
    clarification_question: Optional[str] = Field(
        default=None,
        description="Helpful question asking the user for missing/ambiguous details when clarification_required is true.",
    )


class ParsedSearchResponse(GeminiParsedPayload):
    original_query: str = Field(..., description="Original user query string.")


class DiscoverSearchRequest(BaseModel):
    business_category: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=120)
    website_filter: WebsiteFilterType = Field(default="unknown")
    requested_count: Optional[int] = Field(default=10, ge=1, le=500)
    additional_constraints: List[str] = Field(default_factory=list)
    original_query: Optional[str] = None


class GoogleMapsPlaceCitation(BaseModel):
    name: str
    url: Optional[str] = None
    place_id: Optional[str] = None
    review_snippets: List[str] = Field(default_factory=list)


class DiscoverSearchResponse(BaseModel):
    grounded: bool
    model_used: str
    query_executed: str
    summary_text: str
    search_queries: List[str] = Field(default_factory=list)
    places: List[GoogleMapsPlaceCitation] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: Literal["ok"]
    gemini_configured: bool
    places_configured: bool = False
    places_provider: str = "none"
    model: str


class PlacesSearchRequest(BaseModel):
    business_category: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=120)
    website_filter: WebsiteFilterType = Field(default="unknown")
    requested_count: Optional[int] = Field(default=30, ge=1, le=500)
    additional_constraints: List[str] = Field(default_factory=list)
    original_query: Optional[str] = None


class DiscoveredPlaceBusiness(BaseModel):
    place_id: str
    business_name: str
    category: str
    formatted_address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    website_url: Optional[str] = None
    google_maps_url: Optional[str] = None
    rating: Optional[float] = None
    review_count: Optional[int] = None
    website_status: WebsiteVerificationStatus
    website_verified: bool
    website_verification_note: str
    search_source: Literal[
        "Google Places API (New)",
        "Geoapify Places API",
        "TomTom Search API",
    ] = "Google Places API (New)"
    retrieved_at: str


class PlacesSearchCounts(BaseModel):
    requested_count: Optional[int] = None
    raw_fetched_count: int
    deduplicated_count: int
    returned_after_filter_count: int
    has_website_count: int
    no_website_count: int
    unknown_website_count: int
    pages_fetched: int
    has_more_pages_available: bool


class PlacesSearchResponse(BaseModel):
    query_executed: str
    website_filter_applied: WebsiteFilterType
    counts: PlacesSearchCounts
    businesses: List[DiscoveredPlaceBusiness] = Field(default_factory=list)
    summary_notice: str


class GeminiPdfBusinessPayload(BaseModel):
    business_name: Optional[str] = Field(default=None)
    contact_person: Optional[str] = Field(default=None)
    phone: Optional[str] = Field(default=None)
    alternate_phone: Optional[str] = Field(default=None)
    email: Optional[str] = Field(default=None)
    category: Optional[str] = Field(default=None)
    sector: Optional[str] = Field(default=None)
    address: Optional[str] = Field(default=None)
    city: Optional[str] = Field(default=None)
    state: Optional[str] = Field(default=None)
    country: Optional[str] = Field(default=None)
    website: Optional[str] = Field(default=None)
    website_explicitly_absent: bool = Field(
        default=False,
        description="True ONLY if the PDF text explicitly states no website exists; false if merely blank.",
    )
    source_page: Optional[int] = Field(default=None)
    additional_info: Optional[str] = Field(default=None)
    raw_extracted_text: Optional[str] = Field(default=None)


class GeminiPdfBatchPayload(BaseModel):
    businesses: List[GeminiPdfBusinessPayload] = Field(default_factory=list)


class ExtractedPdfBusiness(BaseModel):
    temp_id: str
    business_name: str
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    alternate_phone: Optional[str] = None
    email: Optional[str] = None
    category: Optional[str] = None
    sector: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    website: Optional[str] = None
    website_status: WebsiteVerificationStatus = "Unknown"
    source_filename: str
    source_page: Optional[int] = None
    additional_info: Optional[str] = None
    raw_extracted_text: Optional[str] = None
    flags: List[str] = Field(default_factory=list)


class PdfExtractionResponse(BaseModel):
    filename: str
    file_size: int
    total_pages: int
    extraction_mode: Literal["gemini_text_pdf", "gemini_multimodal_pdf"] = "gemini_multimodal_pdf"
    model_used: str
    total_detected: int
    extracted_count: int
    missing_info_count: int
    in_pdf_duplicate_count: int
    suspicious_count: int
    warnings: List[str] = Field(default_factory=list)
    businesses: List[ExtractedPdfBusiness] = Field(default_factory=list)
