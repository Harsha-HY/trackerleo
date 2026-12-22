import {
  BusinessLead,
  FollowUpBucket,
  FollowUpItem,
  LeadFilterCriteria,
  LeadPriorityLevel,
  LeadSortConfig,
  LeadWebsiteStatus,
} from '../types/lead';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIstDateTime(value?: string | null): string {
  if (!value) return '—';
  try {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return (
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(parsed) + ' IST'
    );
  } catch {
    return value;
  }
}

export function getValidWhatsAppDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return digits;
}

export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function classifyFollowUpBucket(
  item: FollowUpItem,
  todayIso = getTodayIsoDate()
): FollowUpBucket | 'Cancelled' {
  if (item.status === 'Completed') return 'Completed';
  if (item.status === 'Cancelled') return 'Cancelled';
  if (item.followUpDate < todayIso) return 'Overdue';
  if (item.followUpDate === todayIso) return 'Due Today';
  return 'Upcoming';
}

export function derivePriorityFromWebsiteStatus(
  websiteStatus: LeadWebsiteStatus
): LeadPriorityLevel {
  if (websiteStatus === 'No Website') return 'High';
  if (websiteStatus === 'Has Website') return 'Medium';
  return 'Unverified';
}

export function getFactualPriorityReason(lead: BusinessLead): string {
  if (lead.priority === 'High') {
    if (lead.websiteStatus === 'No Website') {
      return 'Confirmed without a website';
    }
    return `Priority manually set to High (Website status: ${formatWebsiteVerificationLabel(lead.websiteStatus)})`;
  }
  if (lead.priority === 'Medium') {
    if (lead.websiteStatus === 'Has Website') {
      return lead.websiteAssessment?.trim()
        ? lead.websiteAssessment.trim()
        : 'Existing website identified (pending manual assessment)';
    }
    return `Priority manually set to Medium (Website status: ${formatWebsiteVerificationLabel(lead.websiteStatus)})`;
  }
  return lead.unverifiedReason?.trim()
    ? lead.unverifiedReason.trim()
    : 'Website availability has not yet been confirmed';
}

export function getUnverifiedReasonText(lead: BusinessLead): string {
  if (lead.unverifiedReason && lead.unverifiedReason.trim()) {
    return lead.unverifiedReason.trim();
  }
  if (lead.websiteStatus === 'Unknown') {
    return 'Insufficient information to confirm website availability';
  }
  return `Website status is ${lead.websiteStatus}, awaiting priority review`;
}

export function getNextActionForLead(lead: BusinessLead): string {
  if (lead.websiteStatus === 'Unknown') {
    return isValidHttpUrl(lead.googleMapsUrl)
      ? 'Check Google Maps listing or contact business to confirm website'
      : 'Verify website presence before moving to High or Medium';
  }
  if (lead.priority === 'High') {
    return lead.outreachStatus === 'Not Contacted'
      ? 'Initiate outreach'
      : `Outreach in progress (${lead.outreachStatus})`;
  }
  return 'Review existing website manually to assess potential improvements';
}

export function groupLeadsByPriority(leads: BusinessLead[]) {
  return {
    High: leads.filter((l) => l.priority === 'High'),
    Medium: leads.filter((l) => l.priority === 'Medium'),
    Unverified: leads.filter((l) => l.priority === 'Unverified'),
  };
}

export function isValidHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function formatFieldOrFallback(
  value: string | null | undefined,
  fallback = 'Not available'
): string {
  if (!value || !value.trim()) return fallback;
  return value.trim();
}

export function formatWebsiteVerificationLabel(status: BusinessLead['websiteStatus']): string {
  if (status === 'Unknown') return 'Not verified';
  return status;
}

export function filterLeads(
  leads: BusinessLead[],
  criteria: LeadFilterCriteria
): BusinessLead[] {
  const query = criteria.searchQuery.trim().toLowerCase();

  return leads.filter((lead) => {
    if (
      criteria.sector !== 'All' &&
      lead.category !== criteria.sector &&
      lead.sector !== criteria.sector
    ) {
      return false;
    }
    if (
      criteria.location &&
      criteria.location !== 'All' &&
      (lead.city || lead.location) !== criteria.location
    ) {
      return false;
    }
    if (criteria.sourcePdf && criteria.sourcePdf !== 'All') {
      const originLabel = lead.sourcePdfName || lead.searchSource || 'Unknown';
      if (originLabel !== criteria.sourcePdf) return false;
    }
    if (criteria.assignedEmployee && criteria.assignedEmployee !== 'All') {
      if (criteria.assignedEmployee === 'Unassigned') {
        if (lead.assignedEmployeeId || lead.assignedEmployee) return false;
      } else if (
        lead.assignedEmployeeId !== criteria.assignedEmployee &&
        lead.assignedEmployee !== criteria.assignedEmployee
      ) {
        return false;
      }
    }
    if (criteria.websiteStatus !== 'All' && lead.websiteStatus !== criteria.websiteStatus) {
      return false;
    }
    if (criteria.priority !== 'All' && lead.priority !== criteria.priority) {
      return false;
    }
    if (criteria.outreachStatus !== 'All' && lead.outreachStatus !== criteria.outreachStatus) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      lead.businessName,
      lead.contactPerson ?? '',
      lead.phone ?? '',
      lead.alternatePhone ?? '',
      lead.email ?? '',
      lead.location,
      lead.address ?? '',
      lead.category,
      lead.sector ?? '',
      lead.sourcePdfName ?? '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

const PRIORITY_RANK: Record<LeadPriorityLevel, number> = {
  High: 3,
  Medium: 2,
  Unverified: 1,
};

export function sortLeads(leads: BusinessLead[], sort: LeadSortConfig): BusinessLead[] {
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...leads].sort((a, b) => {
    if (sort.field === 'priority') {
      return (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) * factor;
    }
    const aVal = a[sort.field].toLowerCase();
    const bVal = b[sort.field].toLowerCase();
    if (aVal < bVal) return -1 * factor;
    if (aVal > bVal) return 1 * factor;
    return 0;
  });
}

export function paginateLeads(
  leads: BusinessLead[],
  page: number,
  pageSize: number
): { items: BusinessLead[]; totalPages: number; currentPage: number } {
  const totalPages = Math.max(1, Math.ceil(leads.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * pageSize;
  return {
    items: leads.slice(start, start + pageSize),
    totalPages,
    currentPage,
  };
}

function escapeCsvCell(value: string): string {
  const sanitized = value.replace(/\r?\n/g, ' ');
  if (sanitized.includes(',') || sanitized.includes('"')) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function exportLeadsToCsv(leads: BusinessLead[], filename = 'leoaxis-business-leads.csv') {
  if (leads.length === 0) return;

  const headers = [
    'Business Name',
    'Contact Person',
    'Business Category',
    'Sector',
    'Phone Number',
    'Alternate Phone',
    'Email',
    'Location',
    'Address',
    'Website',
    'Website Status',
    'Source PDF / Origin',
    'Source Page',
    'Lead Priority',
    'Outreach Status',
    'Date Added',
    'Notes',
  ];

  const rows = leads.map((lead) =>
    [
      lead.businessName,
      formatFieldOrFallback(lead.contactPerson),
      lead.category,
      formatFieldOrFallback(lead.sector),
      formatFieldOrFallback(lead.phone),
      formatFieldOrFallback(lead.alternatePhone),
      formatFieldOrFallback(lead.email),
      lead.location,
      formatFieldOrFallback(lead.address),
      isValidHttpUrl(lead.website) ? lead.website : 'Not available',
      formatWebsiteVerificationLabel(lead.websiteStatus),
      lead.sourcePdfName || lead.searchSource || 'Not available',
      lead.sourcePage ? String(lead.sourcePage) : 'Not available',
      lead.priority,
      lead.outreachStatus,
      lead.dateAdded,
      lead.notes || 'Not available',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
