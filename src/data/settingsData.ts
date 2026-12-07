import {
  IntegrationMetadata,
  PlatformSettingsState,
  SettingsTabId,
} from '../types/settings';

export const SETTINGS_NAV_ITEMS: {
  id: SettingsTabId;
  label: string;
  description: string;
}[] = [
  {
    id: 'general',
    label: 'General',
    description: 'Platform defaults, company identity & locale',
  },
  {
    id: 'profile',
    label: 'Profile',
    description: 'Your personal workspace contact details',
  },
  {
    id: 'workspace',
    label: 'Workspace',
    description: 'Target geography, sectors & branding',
  },
  {
    id: 'team',
    label: 'Team Management',
    description: 'Team roles & member invitations',
  },
  {
    id: 'lead-management',
    label: 'Lead Management',
    description: 'Classification rules, sorting & categories',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Frontend reminder & alert preferences',
  },
  {
    id: 'integrations',
    label: 'Integrations',
    description: 'External AI, maps, database & messaging APIs',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    description: 'Theme mode & interface density',
  },
  {
    id: 'data-management',
    label: 'Data Management',
    description: 'Record counts, CSV export & local reset',
  },
  {
    id: 'security',
    label: 'Security',
    description: 'Authentication, key safety & privacy guidance',
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsState = {
  general: {
    platformName: 'LeoAxis Smart Lead Generation',
    workspaceName: 'LeoAxis Workspace',
    companyName: 'LeoAxis Technologies Pvt. Ltd.',
    companyWebsite: 'https://www.leoaxis.com/',
    defaultCountry: 'India',
    defaultTimezone: 'Asia/Kolkata',
    defaultDateFormat: 'YYYY-MM-DD',
    defaultCurrency: 'INR',
  },
  profile: {
    photoDataUrl: null,
    fullName: '',
    email: '',
    phone: '',
    jobTitle: '',
  },
  workspace: {
    workspaceName: 'LeoAxis Workspace',
    description: '',
    logoDataUrl: null,
    defaultLeadLocation: '',
    defaultBusinessSectors: [],
    openDetailDrawerOnRowClick: true,
  },
  leadManagement: {
    defaultLeadPriority: 'Unverified',
    websiteClassificationRule: 'strict-verification',
    duplicateDetectionMode: 'name-and-location',
    defaultLeadSorting: 'newest',
    defaultPageSize: 10,
    businessCategories: ['Healthcare', 'Restaurants', 'Education', 'Real Estate', 'Travel', 'Retail'],
    defaultOutreachMessage:
      'Hello {{businessName}} team, I reviewed your business listing and noticed an opportunity to strengthen your online presence with a fast, mobile-ready website. Would you be open to a quick 10-minute chat this week?',
    autoSelectValidPdfRecords: true,
    storeOriginalPdfInSupabase: true,
  },
  notifications: {
    followUpReminders: true,
    newLeadNotifications: true,
    outreachResponseNotifications: true,
    weeklyAnalyticsSummary: false,
    emailNotifications: false,
    inAppNotifications: true,
  },
  appearance: {
    theme: 'light',
    density: 'comfortable',
  },
};

export const INTEGRATIONS_CATALOG: IntegrationMetadata[] = [
  {
    id: 'gemini-api',
    name: 'Gemini API',
    purpose: 'Natural-language query parsing and business discovery intelligence.',
    status: 'Not connected',
    explanation:
      'Used to interpret plain-English search instructions and structure discovery criteria.',
    setupRequirements: [
      'Server-side Gemini API key stored in backend environment secrets (never in browser localStorage).',
      'Backend API proxy or edge function to execute AI requests securely.',
    ],
  },
  {
    id: 'google-maps-grounding',
    name: 'Google Maps Grounding',
    purpose: 'Location-aware business discovery grounded in verified map entities.',
    status: 'Not connected',
    explanation:
      'Enables geographically accurate business discovery with map source attribution.',
    setupRequirements: [
      'Google Cloud project with Maps Grounding enabled.',
      'Server-side integration through backend search endpoint.',
    ],
  },
  {
    id: 'google-places-api',
    name: 'Google Places API',
    purpose: 'Structured business contact details, addresses, and website metadata.',
    status: 'Not connected',
    explanation:
      'Retrieves verified business phone numbers, addresses, and listed website URLs.',
    setupRequirements: [
      'Google Places API (New) enabled with restricted server-side credentials.',
      'Quota and billing configuration on Google Cloud.',
    ],
  },
  {
    id: 'supabase',
    name: 'Supabase',
    purpose: 'Cloud PostgreSQL database, authentication, and team persistence.',
    status: 'Not connected',
    explanation:
      'Replaces temporary browser local storage with multi-user persistent database storage.',
    setupRequirements: [
      'Supabase project URL and publishable anon key.',
      'Database tables with Row-Level Security (RLS) policies and Supabase Auth.',
    ],
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    purpose: 'Frontend WhatsApp draft launcher and future Cloud API outreach sync.',
    status: 'Not connected',
    explanation:
      'Currently supports manual wa.me message drafts only; automated Cloud API messaging is not connected.',
    setupRequirements: [
      'Meta WhatsApp Business Cloud API account and verified phone number ID (for automated messaging).',
      'Webhook endpoint for real delivery and reply tracking.',
    ],
  },
  {
    id: 'google-analytics',
    name: 'Google Analytics',
    purpose: 'Landing page and product usage telemetry.',
    status: 'Not connected',
    explanation:
      'Tracks anonymous traffic and feature adoption once a measurement ID is configured.',
    setupRequirements: [
      'Google Analytics 4 Measurement ID.',
      'Consent banner configuration in accordance with privacy policy.',
    ],
  },
];
