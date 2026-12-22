export type LeadWebsiteStatus = 'No Website' | 'Has Website' | 'Unknown';
export type LeadPriorityLevel = 'High' | 'Medium' | 'Unverified';
export type LeadOutreachStatus =
  | 'Not Contacted'
  | 'Contacted'
  | 'Interested'
  | 'Not Interested'
  | 'No Response'
  | 'Follow-up Required'
  | 'Converted';

export const OUTREACH_STATUS_OPTIONS: LeadOutreachStatus[] = [
  'Not Contacted',
  'Contacted',
  'Interested',
  'Not Interested',
  'No Response',
  'Follow-up Required',
  'Converted',
];

export type OutreachContactMethod =
  | 'WhatsApp'
  | 'Phone Call'
  | 'Email'
  | 'In Person'
  | 'Other';

export const CONTACT_METHOD_OPTIONS: OutreachContactMethod[] = [
  'WhatsApp',
  'Phone Call',
  'Email',
  'In Person',
  'Other',
];

export type FollowUpStatus = 'Scheduled' | 'Completed' | 'Cancelled';
export type FollowUpBucket = 'Due Today' | 'Upcoming' | 'Overdue' | 'Completed';

export interface BusinessLead {
  id: string;
  placeId?: string | null;
  businessName: string;
  category: string;
  sector?: string | null;
  phone: string | null;
  alternatePhone?: string | null;
  email: string | null;
  location: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  address: string | null;
  website: string | null;
  websiteStatus: LeadWebsiteStatus;
  googleMapsUrl: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  searchSource?: string | null;
  sourcePdfId?: string | null;
  sourcePdfName?: string | null;
  sourcePage?: number | null;
  rawExtractedText?: string | null;
  priority: LeadPriorityLevel;
  outreachStatus: LeadOutreachStatus;
  dateAdded: string;
  notes: string;
  unverifiedReason?: string | null;
  websiteAssessment?: string | null;
  contactPerson?: string | null;
  assignedEmployeeId?: string | null;
  assignedEmployee?: string | null;
  lastContactedDate?: string | null;
  nextFollowUpDate?: string | null;
}

export type PdfImportStatus = 'uploaded' | 'extracting' | 'extracted' | 'completed' | 'failed';

export interface PdfExtractedBusinessCandidate {
  tempId: string;
  businessName: string;
  contactPerson: string | null;
  phone: string | null;
  alternatePhone: string | null;
  email: string | null;
  category: string | null;
  sector: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  website: string | null;
  websiteStatus: LeadWebsiteStatus;
  sourceFilename: string;
  sourcePage: number | null;
  additionalInfo: string | null;
  rawExtractedText: string | null;
  flags: string[];
  placeId: string | null;
  duplicateOfLeadId: string | null;
  duplicateReason: string | null;
  duplicateAction: 'import' | 'skip' | 'update_existing';
  selected: boolean;
}

export interface PdfImportRecord {
  id: string;
  filename: string;
  fileSize: number;
  fileStoragePath: string | null;
  totalPages: number;
  extractedCount: number;
  importedCount: number;
  duplicateCount: number;
  failedCount: number;
  importStatus: PdfImportStatus;
  errorMessage: string | null;
  extractedRecords: PdfExtractedBusinessCandidate[];
  modelUsed?: string | null;
  warnings?: string[];
  createdAt: string;
}

export interface OutreachActivityRecord {
  id: string;
  leadId: string;
  contactMethod: OutreachContactMethod;
  contactDate: string;
  outreachStatus: LeadOutreachStatus;
  responseReceived: string;
  notes: string;
  nextFollowUpDate: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  createdAt: string;
}

export interface FollowUpItem {
  id: string;
  leadId: string;
  followUpDate: string;
  contactPerson: string | null;
  assignedEmployee: string | null;
  notes: string;
  status: FollowUpStatus;
  createdAt: string;
}

export interface WorkspaceActivity {
  id: string;
  type: 'priority' | 'outreach' | 'notes' | 'deleted' | 'discovered' | 'followup';
  title: string;
  description: string;
  timestamp: string;
  meta: string;
  leadId?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  createdAt?: string;
}

export interface EmployeeStats {
  assignedLeadsCount: number;
  highPriorityCount: number;
  contactedCount: number;
  interestedCount: number;
  convertedCount: number;
  followUpsDueCount: number;
  followUpsScheduledCount: number;
  outreachLoggedCount: number;
  conversionRate: number;
  lastActivityAt: string | null;
}

export interface EmployeeProfile {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  phone: string | null;
  notes: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  stats: EmployeeStats;
}

export interface EmployeeDetailsBundle {
  employee: EmployeeProfile;
  leads: BusinessLead[];
  outreachActivities: OutreachActivityRecord[];
  followUps: FollowUpItem[];
  activities: WorkspaceActivity[];
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
}

export interface LeadFilterCriteria {
  searchQuery: string;
  sector: string;
  location?: string;
  sourcePdf?: string;
  assignedEmployee?: string;
  websiteStatus: 'All' | LeadWebsiteStatus;
  priority: 'All' | LeadPriorityLevel;
  outreachStatus: 'All' | LeadOutreachStatus;
}

export interface LeadSortConfig {
  field: 'businessName' | 'location' | 'dateAdded' | 'priority';
  direction: 'asc' | 'desc';
}
