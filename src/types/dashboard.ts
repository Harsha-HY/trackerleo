export type DashboardUserRole = 'admin' | 'employee';

export interface DashboardSessionInfo {
  token: string;
  email: string;
  role: DashboardUserRole;
  name: string;
  employeeId: string | null;
  expiresAt: number;
}

export type DashboardNavId =
  | 'overview'
  | 'business-search'
  | 'pdf-import'
  | 'import-history'
  | 'all-leads'
  | 'priority-leads'
  | 'outreach'
  | 'employees'
  | 'analytics';

export type DateRangeKey =
  | 'today'
  | 'last-7-days'
  | 'last-30-days'
  | 'this-month'
  | 'last-month'
  | 'custom';

export interface DashboardMetric {
  id:
    | 'total-businesses'
    | 'pdf-imported'
    | 'high-priority'
    | 'no-website'
    | 'with-website'
    | 'contacted'
    | 'interested'
    | 'followups-due'
    | 'converted';
  label: string;
  value: number;
  statusNote: string;
  tooltip: string;
}

export interface DiscoveryTrendPoint {
  period: string;
  discovered: number;
  noWebsite: number;
}

export interface WebsiteDistributionPoint {
  name: 'No Website' | 'Has Website' | 'Unknown';
  value: number;
  color: string;
}

export interface SectorBreakdownPoint {
  sector: string;
  leads: number;
  opportunity: number;
}

export interface OutreachPerformancePoint {
  stage: string;
  count: number;
}
