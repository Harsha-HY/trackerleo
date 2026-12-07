import { getSupabaseClient } from '../lib/supabaseClient';
import {
  ActivityLogRow,
  BusinessRow,
  FollowUpRow,
  OutreachActivityRow,
  PdfImportRow,
} from '../types/database';
import {
  BusinessLead,
  FollowUpItem,
  OutreachActivityRecord,
  PdfExtractedBusinessCandidate,
  PdfImportRecord,
  WorkspaceActivity,
} from '../types/lead';

export type ServiceErrorCode =
  | 'NOT_CONFIGURED'
  | 'AUTH_REQUIRED'
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR'
  | 'DATABASE_ERROR';

export interface ServiceError {
  code: ServiceErrorCode;
  message: string;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ServiceError };

export function ok<T>(data: T): ServiceResult<T> {
  return { ok: true, data };
}

export function fail<T>(code: ServiceErrorCode, message: string): ServiceResult<T> {
  return { ok: false, error: { code, message } };
}

export function requireSupabaseClient() {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }
  return client;
}

export function normalizeSupabaseError(err: unknown, fallbackMessage: string): ServiceError {
  if (err && typeof err === 'object') {
    const record = err as { message?: unknown; code?: unknown };
    const msg = typeof record.message === 'string' ? record.message : fallbackMessage;
    if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) {
      return {
        code: 'NETWORK_ERROR',
        message: 'Network error communicating with Supabase. Please check your connection.',
      };
    }
    return {
      code: 'DATABASE_ERROR',
      message: msg || fallbackMessage,
    };
  }
  return { code: 'DATABASE_ERROR', message: fallbackMessage };
}

export function mapBusinessRowToLead(row: BusinessRow): BusinessLead {
  const locationParts = [row.city, row.state, row.country].filter(
    (v): v is string => Boolean(v && v.trim())
  );
  return {
    id: row.id,
    placeId: row.place_id,
    businessName: row.business_name,
    category: row.business_category,
    sector: row.sector,
    contactPerson: row.contact_person,
    phone: row.phone,
    alternatePhone: row.alternate_phone,
    email: row.email,
    location: locationParts.join(', ') || 'Not available',
    city: row.city,
    state: row.state,
    country: row.country,
    address: row.address,
    website: row.website_url,
    websiteStatus: row.website_status,
    googleMapsUrl: row.google_maps_url,
    rating: row.rating,
    reviewCount: row.review_count,
    searchSource: row.source,
    sourcePdfId: row.source_pdf_id,
    sourcePdfName: row.source_pdf_name,
    sourcePage: row.source_page,
    rawExtractedText: row.raw_extracted_text,
    priority: row.lead_priority,
    outreachStatus: row.outreach_status,
    dateAdded: row.created_at.slice(0, 10),
    notes: row.notes ?? '',
  };
}

export function mapPdfImportRowToRecord(row: PdfImportRow): PdfImportRecord {
  return {
    id: row.id,
    filename: row.filename,
    fileSize: Number(row.file_size) || 0,
    fileStoragePath: row.file_storage_path,
    totalPages: row.total_pages,
    extractedCount: row.extracted_count,
    importedCount: row.imported_count,
    duplicateCount: row.duplicate_count,
    failedCount: row.failed_count,
    importStatus: row.import_status,
    errorMessage: row.error_message,
    extractedRecords: Array.isArray(row.extracted_records)
      ? (row.extracted_records as PdfExtractedBusinessCandidate[])
      : [],
    createdAt: row.created_at,
  };
}

export function mapOutreachRowToRecord(row: OutreachActivityRow): OutreachActivityRecord {
  return {
    id: row.id,
    leadId: row.business_id,
    contactMethod: row.contact_method,
    contactDate: row.contact_date,
    outreachStatus: row.outreach_status,
    responseReceived: row.response_received,
    notes: row.notes,
    nextFollowUpDate: null,
    createdAt: row.created_at,
  };
}

export function mapFollowUpRowToItem(row: FollowUpRow): FollowUpItem {
  return {
    id: row.id,
    leadId: row.business_id,
    followUpDate: row.followup_date,
    contactPerson: null,
    assignedEmployee: null,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function mapActivityRowToWorkspaceActivity(row: ActivityLogRow): WorkspaceActivity {
  const type =
    row.action === 'priority' ||
    row.action === 'outreach' ||
    row.action === 'notes' ||
    row.action === 'deleted' ||
    row.action === 'discovered' ||
    row.action === 'followup'
      ? row.action
      : 'outreach';

  return {
    id: row.id,
    type,
    title: row.action.charAt(0).toUpperCase() + row.action.slice(1),
    description: row.description,
    timestamp: new Date(row.created_at).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
    meta: String(row.metadata?.meta ?? row.action),
  };
}
