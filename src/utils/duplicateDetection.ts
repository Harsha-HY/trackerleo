import { BusinessLead, PdfExtractedBusinessCandidate } from '../types/lead';

export type DuplicateMatchReason =
  | 'place_id'
  | 'phone'
  | 'name_and_address'
  | 'email';

export interface DuplicateMatchResult {
  matchedLead: BusinessLead;
  reasons: DuplicateMatchReason[];
  conflictingFields: {
    field: string;
    existingValue: string;
    incomingValue: string;
  }[];
}

export function normalizePhoneForMatch(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  // Strip international prefix variance for 10+ digit numbers when comparing
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function normalizeTextForMatch(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeEmailForMatch(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

function collectConflictingFields(
  existing: BusinessLead,
  candidate: PdfExtractedBusinessCandidate
): DuplicateMatchResult['conflictingFields'] {
  const conflicts: DuplicateMatchResult['conflictingFields'] = [];
  const pairs: Array<{
    field: string;
    existingValue: string | null | undefined;
    incomingValue: string | null | undefined;
  }> = [
    { field: 'Business Name', existingValue: existing.businessName, incomingValue: candidate.businessName },
    { field: 'Contact Person', existingValue: existing.contactPerson, incomingValue: candidate.contactPerson },
    { field: 'Phone', existingValue: existing.phone, incomingValue: candidate.phone },
    { field: 'Alt Phone', existingValue: existing.alternatePhone, incomingValue: candidate.alternatePhone },
    { field: 'Email', existingValue: existing.email, incomingValue: candidate.email },
    { field: 'Category', existingValue: existing.category, incomingValue: candidate.category },
    { field: 'Sector', existingValue: existing.sector, incomingValue: candidate.sector },
    { field: 'Address', existingValue: existing.address, incomingValue: candidate.address },
    { field: 'City', existingValue: existing.city, incomingValue: candidate.city },
    { field: 'Website', existingValue: existing.website, incomingValue: candidate.website },
  ];

  for (const item of pairs) {
    const a = (item.existingValue ?? '').trim();
    const b = (item.incomingValue ?? '').trim();
    if (!b || a.toLowerCase() === b.toLowerCase()) continue;
    conflicts.push({
      field: item.field,
      existingValue: a || 'Not Available',
      incomingValue: b,
    });
  }

  return conflicts;
}

/**
 * Four-tier duplicate detector matching Master Prompt Section 5:
 * 1. Existing Place ID (when available)
 * 2. Normalized phone number (including alternate phone)
 * 3. Normalized business name AND address
 * 4. Email address (when available)
 * Never matches unrelated businesses solely on similar names.
 */
export function findDuplicateLead(
  candidate: PdfExtractedBusinessCandidate,
  existingLeads: BusinessLead[]
): DuplicateMatchResult | null {
  const candPlaceId = candidate.placeId?.trim();
  const candPhones = [
    normalizePhoneForMatch(candidate.phone),
    normalizePhoneForMatch(candidate.alternatePhone),
  ].filter((p) => p.length >= 7);
  const candName = normalizeTextForMatch(candidate.businessName);
  const candAddress = normalizeTextForMatch(candidate.address);
  const candEmail = normalizeEmailForMatch(candidate.email);

  for (const existing of existingLeads) {
    const reasons: DuplicateMatchReason[] = [];

    // Tier 1: Place ID
    if (candPlaceId && existing.placeId && candPlaceId === existing.placeId.trim()) {
      reasons.push('place_id');
    }

    // Tier 2: Normalized phone number
    const existingPhones = [
      normalizePhoneForMatch(existing.phone),
      normalizePhoneForMatch(existing.alternatePhone),
    ].filter((p) => p.length >= 7);

    if (candPhones.some((p) => existingPhones.includes(p))) {
      reasons.push('phone');
    }

    // Tier 3: Normalized business name AND normalized address
    const existingName = normalizeTextForMatch(existing.businessName);
    const existingAddress = normalizeTextForMatch(existing.address);
    if (
      candName.length >= 3 &&
      candAddress.length >= 5 &&
      candName === existingName &&
      (candAddress === existingAddress ||
        candAddress.includes(existingAddress) ||
        existingAddress.includes(candAddress))
    ) {
      reasons.push('name_and_address');
    }

    // Tier 4: Email address
    const existingEmail = normalizeEmailForMatch(existing.email);
    if (candEmail && existingEmail && candEmail === existingEmail) {
      reasons.push('email');
    }

    if (reasons.length > 0) {
      return {
        matchedLead: existing,
        reasons,
        conflictingFields: collectConflictingFields(existing, candidate),
      };
    }
  }

  return null;
}

export function buildCandidateDuplicateStatus(
  candidate: PdfExtractedBusinessCandidate,
  existingLeads: BusinessLead[]
): PdfExtractedBusinessCandidate {
  const match = findDuplicateLead(candidate, existingLeads);
  if (!match) {
    return {
      ...candidate,
      duplicateOfLeadId: null,
      duplicateReason: null,
      duplicateAction: 'import',
    };
  }

  const reasonLabels: Record<DuplicateMatchReason, string> = {
    place_id: 'Place ID match',
    phone: 'Phone number match',
    name_and_address: 'Business name & address match',
    email: 'Email match',
  };

  return {
    ...candidate,
    duplicateOfLeadId: match.matchedLead.id,
    duplicateReason: match.reasons.map((r) => reasonLabels[r]).join(' + '),
    duplicateAction: candidate.duplicateAction === 'update_existing' ? 'update_existing' : 'skip',
    selected: false,
  };
}
