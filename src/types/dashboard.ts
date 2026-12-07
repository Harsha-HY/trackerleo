export type DashboardNavId =
  | 'overview'
  | 'all-leads'
  | 'priority-leads'
  | 'outreach'
  | 'analytics'
  | 'settings'
  | 'business-search';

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
    | 'no-website'
    | 'with-website'
    | 'contacted'
    | 'interested'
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
