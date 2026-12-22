import { resolvePublicApiBaseUrl } from '../config/publicRuntimeConfig';

export type WebsiteFilterType = 'no_website' | 'has_website' | 'any' | 'unknown';

export interface ParsedSearchIntent {
  original_query: string;
  business_category: string | null;
  location: string | null;
  requested_count: number | null;
  website_filter: WebsiteFilterType;
  additional_constraints: string[];
  confidence_score: number;
  clarification_required: boolean;
  clarification_question: string | null;
}

export interface GoogleMapsPlaceCitation {
  name: string;
  url: string | null;
  place_id: string | null;
  review_snippets: string[];
}

export interface DiscoverSearchRequest {
  business_category: string;
  location: string;
  website_filter: WebsiteFilterType;
  requested_count: number | null;
  additional_constraints: string[];
  original_query?: string;
}

export interface DiscoverSearchResponse {
  grounded: boolean;
  model_used: string;
  query_executed: string;
  summary_text: string;
  search_queries: string[];
  places: GoogleMapsPlaceCitation[];
}

export type ApiCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; statusCode?: number };

export interface PlacesSearchRequest {
  business_category: string;
  location: string;
  website_filter: WebsiteFilterType;
  requested_count: number | null;
  additional_constraints: string[];
  original_query?: string;
}

export interface DiscoveredPlaceBusiness {
  place_id: string;
  business_name: string;
  category: string;
  formatted_address: string | null;
  city: string | null;
  phone: string | null;
  website_url: string | null;
  google_maps_url: string | null;
  rating: number | null;
  review_count: number | null;
  website_status: 'Has Website' | 'No Website' | 'Unknown';
  website_verified: boolean;
  website_verification_note: string;
  search_source: 'Google Places API (New)' | 'Geoapify Places API' | 'TomTom Search API';
  retrieved_at: string;
}

export interface PlacesSearchCounts {
  requested_count: number | null;
  raw_fetched_count: number;
  deduplicated_count: number;
  returned_after_filter_count: number;
  has_website_count: number;
  no_website_count: number;
  unknown_website_count: number;
  pages_fetched: number;
  has_more_pages_available: boolean;
}

export interface PlacesSearchResponse {
  query_executed: string;
  website_filter_applied: WebsiteFilterType;
  counts: PlacesSearchCounts;
  businesses: DiscoveredPlaceBusiness[];
  summary_notice: string;
}

export interface ExtractedPdfBusiness {
  temp_id: string;
  business_name: string;
  contact_person: string | null;
  phone: string | null;
  alternate_phone: string | null;
  email: string | null;
  category: string | null;
  sector: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  website: string | null;
  website_status: 'Has Website' | 'No Website' | 'Unknown';
  source_filename: string;
  source_page: number | null;
  additional_info: string | null;
  raw_extracted_text: string | null;
  flags: string[];
}

export interface PdfExtractionResponse {
  filename: string;
  file_size: number;
  total_pages: number;
  extraction_mode: 'gemini_text_pdf' | 'gemini_multimodal_pdf';
  model_used: string;
  total_detected: number;
  extracted_count: number;
  missing_info_count: number;
  in_pdf_duplicate_count: number;
  suspicious_count: number;
  warnings: string[];
  businesses: ExtractedPdfBusiness[];
}

export interface BackendHealthStatus {
  status: 'ok';
  gemini_configured: boolean;
  places_configured: boolean;
  places_provider?: string;
  model: string;
}

export interface DashboardLoginResponse {
  authenticated: boolean;
  email: string;
  role: 'admin' | 'employee';
  name: string;
  employee_id: string | null;
  token: string;
  expires_at: number;
}

export interface DashboardVerifyResponse {
  authenticated: boolean;
  email: string;
  role: 'admin' | 'employee';
  name: string;
  employee_id: string | null;
}

const API_BASE_URL = resolvePublicApiBaseUrl();

function readBearerTokenSafe(): string | null {
  try {
    const raw =
      window.sessionStorage.getItem('leoaxis_dashboard_auth_v1') ||
      window.localStorage.getItem('leoaxis_dashboard_auth_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; expiresAt?: number };
    if (!parsed.token || !parsed.expiresAt || parsed.expiresAt * 1000 <= Date.now()) {
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

export async function checkBackendHealth(): Promise<BackendHealthStatus | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendHealthStatus;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function postSearchApi<TReq, TRes>(
  endpointPath: string,
  payload: TReq,
  timeoutMessage: string
): Promise<ApiCallResult<TRes>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);

  try {
    const token = readBearerTokenSafe();
    const response = await fetch(`${API_BASE_URL}${endpointPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token && endpointPath !== '/api/auth/login'
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `Backend returned status ${response.status}.`;
      try {
        const body = (await response.json()) as { detail?: unknown };
        if (typeof body.detail === 'string' && body.detail.trim()) {
          detail = body.detail;
        }
      } catch {
        // Use fallback status message
      }
      return { ok: false, error: detail, statusCode: response.status };
    }

    const data = (await response.json()) as TRes;
    return { ok: true, data };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        error: timeoutMessage,
      };
    }
    return {
      ok: false,
      error:
        'Could not reach the LeoAxis FastAPI backend. Ensure the backend server is running on ' +
        API_BASE_URL +
        '.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function parseBusinessSearchQuery(
  query: string
): Promise<ApiCallResult<ParsedSearchIntent>> {
  const trimmed = query.trim();
  if (trimmed.length < 3) {
    return {
      ok: false,
      error: 'Please enter at least 3 characters describing the businesses you want to find.',
    };
  }

  return postSearchApi<{ query: string }, ParsedSearchIntent>(
    '/api/search/parse',
    { query: trimmed },
    'The search interpretation request timed out. Please try again.'
  );
}

export async function discoverBusinessesWithMapsGrounding(
  request: DiscoverSearchRequest
): Promise<ApiCallResult<DiscoverSearchResponse>> {
  return postSearchApi<DiscoverSearchRequest, DiscoverSearchResponse>(
    '/api/search/discover',
    request,
    'The Google Maps discovery request timed out. Please try again.'
  );
}

export async function searchBusinessesWithPlaces(
  request: PlacesSearchRequest
): Promise<ApiCallResult<PlacesSearchResponse>> {
  return postSearchApi<PlacesSearchRequest, PlacesSearchResponse>(
    '/api/places/search',
    request,
    'The Google Places API search request timed out. Please try again.'
  );
}

async function attemptExtractPdfOnce(
  file: File
): Promise<ApiCallResult<PdfExtractionResponse>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 120000);
  const formData = new FormData();
  formData.append('file', file);

  try {
    const token = readBearerTokenSafe();
    const response = await fetch(`${API_BASE_URL}/api/pdf/extract`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `PDF extraction failed with status ${response.status}.`;
      try {
        const body = (await response.json()) as { detail?: unknown };
        if (typeof body.detail === 'string' && body.detail.trim()) {
          detail = body.detail;
        }
      } catch {
        // Fallback status text
      }
      return { ok: false, error: detail, statusCode: response.status };
    }

    const data = (await response.json()) as PdfExtractionResponse;
    return { ok: true, data };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        error: 'PDF extraction timed out. Try a smaller PDF or retry extraction.',
        statusCode: 504,
      };
    }
    return {
      ok: false,
      error:
        'Could not reach the LeoAxis FastAPI backend. Ensure the backend server is running on ' +
        API_BASE_URL +
        '.',
      statusCode: 503,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function extractPdfLeads(
  file: File
): Promise<ApiCallResult<PdfExtractionResponse>> {
  const first = await attemptExtractPdfOnce(file);
  if (first.ok) return first;

  const isTransient =
    first.statusCode === 502 ||
    first.statusCode === 503 ||
    first.statusCode === 504 ||
    first.statusCode === undefined;

  if (!isTransient) return first;

  // Allow cold-starting backend containers or brief Gemini upstream spikes to settle before one automatic retry
  await new Promise((resolve) => window.setTimeout(resolve, 2500));
  return attemptExtractPdfOnce(file);
}

export async function loginToDashboard(
  email: string,
  password: string
): Promise<ApiCallResult<DashboardLoginResponse>> {
  const attempt = async () =>
    postSearchApi<{ email: string; password: string }, DashboardLoginResponse>(
      '/api/auth/login',
      { email, password },
      'Login request timed out. Please try again.'
    );

  let latest = await attempt();
  for (const delayMs of [1500, 2500, 3500]) {
    if (latest.ok || latest.statusCode === 401 || latest.statusCode === 422) {
      return latest;
    }
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    latest = await attempt();
  }
  return latest;
}

async function verifyDashboardSessionOnce(
  token: string
): Promise<ApiCallResult<DashboardVerifyResponse>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/verify`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, error: 'Session expired.', statusCode: res.status };
    }
    const data = (await res.json()) as DashboardVerifyResponse;
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Could not verify session.', statusCode: 503 };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function verifyDashboardSession(
  token: string
): Promise<ApiCallResult<DashboardVerifyResponse>> {
  let latest = await verifyDashboardSessionOnce(token);
  for (const delayMs of [1500, 2500, 3500]) {
    if (latest.ok || latest.statusCode === 401) {
      return latest;
    }
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    latest = await verifyDashboardSessionOnce(token);
  }
  return latest;
}
