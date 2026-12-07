import {
  BusinessLead,
  FollowUpItem,
  OutreachActivityRecord,
  PdfImportRecord,
  WorkspaceActivity,
} from '../types/lead';

const LEADS_STORAGE_KEY = 'leoaxis_workspace_leads_v1';
const ACTIVITY_STORAGE_KEY = 'leoaxis_workspace_activity_v1';
const OUTREACH_STORAGE_KEY = 'leoaxis_workspace_outreach_v1';
const FOLLOWUPS_STORAGE_KEY = 'leoaxis_workspace_followups_v1';
const PDF_IMPORTS_STORAGE_KEY = 'leoaxis_workspace_pdf_imports_v1';

function normalizeOutreachStatus(status: string): BusinessLead['outreachStatus'] {
  if (status === 'Follow-up') return 'Follow-up Required';
  const allowed: BusinessLead['outreachStatus'][] = [
    'Not Contacted',
    'Contacted',
    'Interested',
    'Not Interested',
    'No Response',
    'Follow-up Required',
    'Converted',
  ];
  return allowed.includes(status as BusinessLead['outreachStatus'])
    ? (status as BusinessLead['outreachStatus'])
    : 'Not Contacted';
}

export function loadStoredLeads(): BusinessLead[] {
  try {
    const raw = window.localStorage.getItem(LEADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      outreachStatus: normalizeOutreachStatus(item.outreachStatus),
    }));
  } catch {
    return [];
  }
}

export function saveStoredLeads(leads: BusinessLead[]): void {
  try {
    window.localStorage.setItem(LEADS_STORAGE_KEY, JSON.stringify(leads));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredActivities(): WorkspaceActivity[] {
  try {
    const raw = window.localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredActivities(activities: WorkspaceActivity[]): void {
  try {
    window.localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(activities.slice(0, 25)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredOutreachActivities(): OutreachActivityRecord[] {
  try {
    const raw = window.localStorage.getItem(OUTREACH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredOutreachActivities(records: OutreachActivityRecord[]): void {
  try {
    window.localStorage.setItem(OUTREACH_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredFollowUps(): FollowUpItem[] {
  try {
    const raw = window.localStorage.getItem(FOLLOWUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredFollowUps(items: FollowUpItem[]): void {
  try {
    window.localStorage.setItem(FOLLOWUPS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredPdfImports(): PdfImportRecord[] {
  try {
    const raw = window.localStorage.getItem(PDF_IMPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredPdfImports(records: PdfImportRecord[]): void {
  try {
    window.localStorage.setItem(PDF_IMPORTS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}
