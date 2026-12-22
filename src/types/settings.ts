export type SettingsTabId =
  | 'general'
  | 'profile'
  | 'workspace'
  | 'team'
  | 'lead-management'
  | 'notifications'
  | 'integrations'
  | 'appearance'
  | 'data-management'
  | 'security';

export interface GeneralSettings {
  platformName: string;
  workspaceName: string;
  companyName: string;
  companyWebsite: string;
  defaultCountry: string;
  defaultTimezone: string;
  defaultDateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  defaultCurrency: 'INR' | 'EUR' | 'USD';
}

export interface ProfileSettings {
  photoDataUrl: string | null;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
}

export interface WorkspaceSettings {
  workspaceName: string;
  description: string;
  logoDataUrl: string | null;
  defaultLeadLocation: string;
  defaultBusinessSectors: string[];
  openDetailDrawerOnRowClick: boolean;
}

export interface LeadManagementSettings {
  defaultLeadPriority: 'Unverified' | 'High' | 'Medium';
  websiteClassificationRule: 'strict-verification' | 'mark-unknown-until-checked';
  duplicateDetectionMode: 'name-and-location' | 'phone-number' | 'disabled';
  defaultLeadSorting: 'newest' | 'oldest' | 'name-asc' | 'priority-high';
  defaultPageSize: 10 | 25 | 50;
  businessCategories: string[];
  defaultOutreachMessage: string;
  autoSelectValidPdfRecords: boolean;
  storeOriginalPdfInSupabase: boolean;
}

export interface NotificationSettings {
  followUpReminders: boolean;
  newLeadNotifications: boolean;
  outreachResponseNotifications: boolean;
  weeklyAnalyticsSummary: boolean;
  emailNotifications: boolean;
  inAppNotifications: boolean;
}

export type ThemePreference =
  | 'light'
  | 'dark'
  | 'system'
  | 'obsidian'
  | 'stealth'
  | 'espresso'
  | 'forest'
  | 'ivory'
  | 'sand';
export type DensityPreference = 'comfortable' | 'compact';

export interface AppearanceSettings {
  theme: ThemePreference;
  density: DensityPreference;
  fontColor?: string;
}

export interface PlatformSettingsState {
  general: GeneralSettings;
  profile: ProfileSettings;
  workspace: WorkspaceSettings;
  leadManagement: LeadManagementSettings;
  notifications: NotificationSettings;
  appearance: AppearanceSettings;
}

export interface IntegrationMetadata {
  id:
    | 'gemini-api'
    | 'google-maps-grounding'
    | 'google-places-api'
    | 'supabase'
    | 'whatsapp'
    | 'google-analytics';
  name: string;
  purpose: string;
  status: 'Not connected';
  explanation: string;
  setupRequirements: string[];
}
