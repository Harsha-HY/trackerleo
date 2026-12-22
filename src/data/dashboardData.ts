import { DashboardNavId, DateRangeKey } from '../types/dashboard';

export const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'last-7-days', label: 'Last 7 days' },
  { key: 'last-30-days', label: 'Last 30 days' },
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: 'custom', label: 'Custom date range' },
];

export const DASHBOARD_NAV_META: Record<
  DashboardNavId,
  { title: string; breadcrumb: string; description: string }
> = {
  overview: {
    title: 'Business Intelligence Overview',
    breadcrumb: 'Overview',
    description:
      'Track business opportunities, discover prospects and monitor your outreach performance.',
  },
  'all-leads': {
    title: 'All Business Leads',
    breadcrumb: 'All Leads',
    description: 'Discover, organise and manage all your business prospects in one place.',
  },
  'priority-leads': {
    title: 'Priority Business Opportunities',
    breadcrumb: 'Priority Leads',
    description:
      'Focus on businesses with potential website-development and redesign opportunities.',
  },
  outreach: {
    title: 'Outreach Management',
    breadcrumb: 'Outreach',
    description:
      'Manage business conversations, track responses and never miss a follow-up.',
  },
  employees: {
    title: 'Employees & Client Assignments',
    breadcrumb: 'Employees',
    description:
      'Create employee login profiles, assign business clients, and inspect each employee’s complete live workspace and outreach history.',
  },
  analytics: {
    title: 'Analytics & Performance',
    breadcrumb: 'Analytics',
    description:
      'Understand lead discovery, website opportunities and outreach performance through real-time business insights.',
  },
  'business-search': {
    title: 'AI Business Search',
    breadcrumb: 'Business Search',
    description:
      'Describe the businesses you want to discover in plain language. Gemini structures your search intent before discovery.',
  },
  'pdf-import': {
    title: 'AI PDF Lead Import',
    breadcrumb: 'PDF Import',
    description:
      'Upload business directory PDFs, extract structured records with Gemini AI, review duplicates, and import verified leads.',
  },
  'import-history': {
    title: 'PDF Import History',
    breadcrumb: 'Import History',
    description:
      'Inspect processed PDF batches, extracted vs. imported counts, retry failed files, and audit source traceability.',
  },
};

export const WORKSPACE_ACCOUNT = {
  name: 'LeoAxis Workspace',
  role: 'Local Workspace Mode',
  email: 'info@leoaxis.com',
  initials: 'LW',
};
