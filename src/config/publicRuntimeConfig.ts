// Public client-safe configuration (no secret keys or private credentials).
// Vite env vars take priority when set; Embarko static builds (which omit .env files)
// fall back to public Supabase publishable credentials and the Embarko API origin.

export const PUBLIC_SUPABASE_URL = 'https://jjeucfmtuqswjbmpcful.supabase.co';
export const PUBLIC_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_VHqQShbTle20L3LktHeYFw_lUavOK5O';
export const EMBARKO_API_BASE_URL = 'https://leoaxis-lead-api.embarko.app';

export function resolvePublicApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL;
  if (raw !== undefined && raw.trim() !== '') {
    return raw.trim().replace(/\/+$/, '');
  }
  if (import.meta.env.DEV) {
    return 'http://127.0.0.1:8000';
  }
  if (
    typeof window !== 'undefined' &&
    window.location.hostname.endsWith('.embarko.app')
  ) {
    return EMBARKO_API_BASE_URL;
  }
  return '';
}
