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
  phone: string | null;
  email: string | null;
  location: string;
  address: string | null;
  website: string | null;
  websiteStatus: LeadWebsiteStatus;
  googleMapsUrl: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  searchSource?: string | null;
  priority: LeadPriorityLevel;
  outreachStatus: LeadOutreachStatus;
  dateAdded: string;
  notes: string;
  unverifiedReason?: string | null;
  websiteAssessment?: string | null;
  contactPerson?: string | null;
  assignedEmployee?: string | null;
  lastContactedDate?: string | null;
  nextFollowUpDate?: string | null;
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
  websiteStatus: 'All' | LeadWebsiteStatus;
  priority: 'All' | LeadPriorityLevel;
  outreachStatus: 'All' | LeadOutreachStatus;
}

export interface LeadSortConfig {
  field: 'businessName' | 'location' | 'dateAdded' | 'priority';
  direction: 'asc' | 'desc';
}
