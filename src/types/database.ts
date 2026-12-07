import {
  FollowUpStatus,
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
  OutreachContactMethod,
} from './lead';

export type WorkspaceRole = 'owner' | 'admin' | 'member';
export type SearchExecutionStatus = 'pending' | 'completed' | 'failed';
export type WebsiteVerificationStatus = 'Verified' | 'Not verified';
export type PdfImportRowStatus = 'uploaded' | 'extracting' | 'extracted' | 'completed' | 'failed';

export type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  job_title: string | null;
  created_at: string;
  updated_at: string;
};

export type WorkspaceRow = {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export type WorkspaceMemberRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  created_at: string;
};

export type BusinessRow = {
  id: string;
  workspace_id: string;
  place_id: string | null;
  business_name: string;
  business_category: string;
  contact_person: string | null;
  phone: string | null;
  alternate_phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  sector: string | null;
  website_url: string | null;
  website_status: LeadWebsiteStatus;
  website_verification_status: WebsiteVerificationStatus;
  google_maps_url: string | null;
  rating: number | null;
  review_count: number | null;
  lead_priority: LeadPriorityLevel;
  outreach_status: LeadOutreachStatus;
  notes: string;
  source: string | null;
  source_pdf_id: string | null;
  source_pdf_name: string | null;
  source_page: number | null;
  raw_extracted_text: string | null;
  source_retrieved_at: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
};

export type PdfImportRow = {
  id: string;
  workspace_id: string;
  user_id: string | null;
  filename: string;
  file_size: number;
  file_storage_path: string | null;
  total_pages: number;
  extracted_count: number;
  imported_count: number;
  duplicate_count: number;
  failed_count: number;
  import_status: PdfImportRowStatus;
  error_message: string | null;
  extracted_records: unknown[];
  created_at: string;
  updated_at: string;
};

export type SearchRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  search_query: string;
  interpreted_category: string | null;
  interpreted_location: string | null;
  requested_count: number | null;
  actual_count: number;
  search_status: SearchExecutionStatus;
  created_at: string;
};

export type OutreachActivityRow = {
  id: string;
  workspace_id: string;
  business_id: string;
  user_id: string;
  contact_method: OutreachContactMethod;
  contact_date: string;
  outreach_status: LeadOutreachStatus;
  response_received: string;
  notes: string;
  created_at: string;
};

export type FollowUpRow = {
  id: string;
  workspace_id: string;
  business_id: string;
  assigned_to: string | null;
  followup_date: string;
  status: FollowUpStatus;
  notes: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ActivityLogRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  business_id: string | null;
  action: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Omit<ProfileRow, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<ProfileRow, 'id' | 'created_at' | 'updated_at'>>;
        Relationships: [];
      };
      workspaces: {
        Row: WorkspaceRow;
        Insert: Omit<WorkspaceRow, 'id' | 'created_at' | 'updated_at'> & { id?: string };
        Update: Partial<Omit<WorkspaceRow, 'id' | 'created_at' | 'updated_at'>>;
        Relationships: [];
      };
      workspace_members: {
        Row: WorkspaceMemberRow;
        Insert: Omit<WorkspaceMemberRow, 'id' | 'created_at'> & { id?: string };
        Update: Partial<Omit<WorkspaceMemberRow, 'id' | 'created_at'>>;
        Relationships: [];
      };
      businesses: {
        Row: BusinessRow;
        Insert: Omit<BusinessRow, 'id' | 'created_at' | 'updated_at'> & { id?: string };
        Update: Partial<Omit<BusinessRow, 'id' | 'created_at' | 'updated_at'>>;
        Relationships: [];
      };
      searches: {
        Row: SearchRow;
        Insert: Omit<SearchRow, 'id' | 'created_at'> & { id?: string };
        Update: Partial<Omit<SearchRow, 'id' | 'created_at'>>;
        Relationships: [];
      };
      pdf_imports: {
        Row: PdfImportRow;
        Insert: Omit<PdfImportRow, 'id' | 'created_at' | 'updated_at'> & { id?: string };
        Update: Partial<Omit<PdfImportRow, 'id' | 'created_at' | 'updated_at'>>;
        Relationships: [];
      };
      outreach_activities: {
        Row: OutreachActivityRow;
        Insert: Omit<OutreachActivityRow, 'id' | 'created_at'> & { id?: string };
        Update: Partial<Omit<OutreachActivityRow, 'id' | 'created_at'>>;
        Relationships: [];
      };
      followups: {
        Row: FollowUpRow;
        Insert: Omit<FollowUpRow, 'id' | 'created_at' | 'updated_at'> & { id?: string };
        Update: Partial<Omit<FollowUpRow, 'id' | 'created_at' | 'updated_at'>>;
        Relationships: [];
      };
      activity_logs: {
        Row: ActivityLogRow;
        Insert: Omit<ActivityLogRow, 'id' | 'created_at'> & { id?: string };
        Update: Partial<Omit<ActivityLogRow, 'id' | 'created_at'>>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
