import { resolvePublicApiBaseUrl } from '../config/publicRuntimeConfig';
import {
  BusinessLead,
  FollowUpItem,
  OutreachActivityRecord,
  PdfExtractedBusinessCandidate,
  PdfImportRecord,
  WorkspaceActivity,
} from '../types/lead';
import { ApiCallResult } from './businessSearchApi';

export const DASHBOARD_SESSION_STORAGE_KEY = 'leoaxis_dashboard_auth_v1';
export const DASHBOARD_LOGIN_EVENT = 'leoaxis:dashboard-login';
export const DASHBOARD_LOGOUT_EVENT = 'leoaxis:dashboard-logout';

const API_BASE_URL = resolvePublicApiBaseUrl();

export function getStoredDashboardToken(): string | null {
  try {
    const raw =
      window.sessionStorage.getItem(DASHBOARD_SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(DASHBOARD_SESSION_STORAGE_KEY);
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

async function workspaceRequestOnce<T>(
  path: string,
  token: string,
  init?: RequestInit
): Promise<ApiCallResult<T>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = `Workspace API returned ${res.status}.`;
      try {
        const body = (await res.json()) as { detail?: unknown };
        if (typeof body.detail === 'string' && body.detail.trim()) detail = body.detail;
      } catch {
        // Fallback
      }
      return { ok: false, error: detail, statusCode: res.status };
    }
    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: 'Could not reach shared workspace server.',
      statusCode: 503,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

const WORKSPACE_RETRY_DELAYS_MS = [1500, 2500, 3500, 5000];

async function workspaceRequest<T>(
  path: string,
  init?: RequestInit
): Promise<ApiCallResult<T>> {
  const token = getStoredDashboardToken();
  if (!token) {
    return { ok: false, error: 'Dashboard login required.', statusCode: 401 };
  }

  let latest = await workspaceRequestOnce<T>(path, token, init);
  for (const delayMs of WORKSPACE_RETRY_DELAYS_MS) {
    if (
      latest.ok ||
      latest.statusCode === 400 ||
      latest.statusCode === 401 ||
      latest.statusCode === 404
    ) {
      return latest;
    }
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    latest = await workspaceRequestOnce<T>(path, token, init);
  }
  return latest;
}

export interface WorkspaceStateBundle {
  leads: BusinessLead[];
  pdfImports: PdfImportRecord[];
  outreachActivities: OutreachActivityRecord[];
  followUps: FollowUpItem[];
  activities: WorkspaceActivity[];
}

export const workspaceApi = {
  getState: () => workspaceRequest<WorkspaceStateBundle>('/api/workspace/state'),

  createLead: (payload: Record<string, unknown>) =>
    workspaceRequest<{ status: 'saved' | 'duplicate'; lead: BusinessLead }>(
      '/api/workspace/leads',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateLead: (leadId: string, patch: object) =>
    workspaceRequest<{ lead: BusinessLead }>(
      `/api/workspace/leads/${encodeURIComponent(leadId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    ),

  deleteLead: (leadId: string) =>
    workspaceRequest<{ deleted: boolean }>(
      `/api/workspace/leads/${encodeURIComponent(leadId)}`,
      { method: 'DELETE' }
    ),

  importPdfBatch: (payload: {
    filename: string;
    fileSize: number;
    totalPages: number;
    modelUsed: string | null;
    warnings: string[];
    candidates: PdfExtractedBusinessCandidate[];
    importStatus?: string;
    errorMessage?: string | null;
  }) =>
    workspaceRequest<{
      importRecord: PdfImportRecord;
      importedCount: number;
      updatedDuplicateCount: number;
      skippedCount: number;
      insertedLeads: BusinessLead[];
    }>('/api/workspace/pdf-imports', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deletePdfImport: (importId: string) =>
    workspaceRequest<{ deleted: boolean }>(
      `/api/workspace/pdf-imports/${encodeURIComponent(importId)}`,
      { method: 'DELETE' }
    ),

  createOutreach: (payload: {
    leadId: string;
    contactMethod: string;
    contactDate: string;
    outreachStatus: string;
    responseReceived: string;
    notes: string;
    nextFollowUpDate: string | null;
  }) =>
    workspaceRequest<{
      activity: OutreachActivityRecord;
      followUp: FollowUpItem | null;
    }>('/api/workspace/outreach', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createFollowUp: (payload: {
    leadId: string;
    followUpDate: string;
    notes: string;
  }) =>
    workspaceRequest<{ followUp: FollowUpItem }>('/api/workspace/followups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFollowUp: (followUpId: string, patch: { followUpDate?: string; status?: string }) =>
    workspaceRequest<{ followUp: FollowUpItem }>(
      `/api/workspace/followups/${encodeURIComponent(followUpId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    ),
};
