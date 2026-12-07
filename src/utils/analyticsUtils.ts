import { DateRangeKey } from '../types/dashboard';
import {
  BusinessLead,
  FollowUpItem,
  OutreachActivityRecord,
} from '../types/lead';

export type DiscoveryGranularity = 'day' | 'week' | 'month';

export interface DateWindow {
  key: DateRangeKey;
  label: string;
  startDate: string | null;
  endDate: string | null;
}

export interface AnalyticsOverviewTotals {
  totalDiscovered: number;
  withoutWebsites: number;
  withWebsites: number;
  unverified: number;
  contacted: number;
  interested: number;
  converted: number;
}

export interface DiscoverySeriesPoint {
  period: string;
  discovered: number;
}

export interface WebsiteOpportunityPoint {
  name: 'No Website' | 'Has Website' | 'Unknown';
  count: number;
  percentage: number;
  color: string;
}

export interface SectorAnalyticsPoint {
  sector: string;
  count: number;
}

export interface OutreachAnalyticsTotals {
  contacted: number;
  interested: number;
  notInterested: number;
  noResponse: number;
  followUpsCompleted: number;
  converted: number;
}

export interface FunnelStagePoint {
  stage: 'Businesses Discovered' | 'Contacted' | 'Interested' | 'Converted';
  count: number;
  rateFromDiscovered: number;
  definition: string;
}

export interface GeographicAnalyticsPoint {
  location: string;
  count: number;
}

export interface EmployeePerformanceRow {
  employeeName: string;
  assignedLeads: number;
  businessesContacted: number;
  interestedResponses: number;
  convertedBusinesses: number;
  followUpsCompleted: number;
}

export interface AnalyticsReportBundle {
  window: DateWindow;
  overview: AnalyticsOverviewTotals;
  discoverySeries: DiscoverySeriesPoint[];
  websiteOpportunity: WebsiteOpportunityPoint[];
  sectorTotals: SectorAnalyticsPoint[];
  outreachTotals: OutreachAnalyticsTotals;
  funnelStages: FunnelStagePoint[];
  geographicTotals: GeographicAnalyticsPoint[];
  employeePerformance: EmployeePerformanceRow[];
  hasAnyData: boolean;
}

function formatIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function safePercent(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(1));
}

export function dedupeLeadsById(leads: BusinessLead[]): BusinessLead[] {
  const seen = new Set<string>();
  const unique: BusinessLead[] = [];
  for (const lead of leads) {
    if (!lead?.id || seen.has(lead.id)) continue;
    seen.add(lead.id);
    unique.push(lead);
  }
  return unique;
}

export function resolveDateWindow(
  rangeKey: DateRangeKey,
  customStart: string,
  customEnd: string,
  referenceDate = new Date()
): DateWindow {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const todayIso = formatIso(today);

  if (rangeKey === 'today') {
    return {
      key: rangeKey,
      label: 'Today',
      startDate: todayIso,
      endDate: todayIso,
    };
  }
  if (rangeKey === 'last-7-days') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return {
      key: rangeKey,
      label: 'Last 7 days',
      startDate: formatIso(start),
      endDate: todayIso,
    };
  }
  if (rangeKey === 'last-30-days') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return {
      key: rangeKey,
      label: 'Last 30 days',
      startDate: formatIso(start),
      endDate: todayIso,
    };
  }
  if (rangeKey === 'this-month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return {
      key: rangeKey,
      label: 'This month',
      startDate: formatIso(start),
      endDate: todayIso,
    };
  }
  if (rangeKey === 'last-month') {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const end = new Date(today.getFullYear(), today.getMonth(), 0);
    return {
      key: rangeKey,
      label: 'Last month',
      startDate: formatIso(start),
      endDate: formatIso(end),
    };
  }
  return {
    key: 'custom',
    label: 'Custom date range',
    startDate: customStart || null,
    endDate: customEnd || null,
  };
}

export function isDateInWindow(dateStr: string | null | undefined, window: DateWindow): boolean {
  if (!dateStr) return false;
  if (window.startDate && dateStr < window.startDate) return false;
  if (window.endDate && dateStr > window.endDate) return false;
  return true;
}

function getBucketKey(dateIso: string, granularity: DiscoveryGranularity): string {
  if (granularity === 'month') {
    return dateIso.slice(0, 7);
  }
  if (granularity === 'week') {
    const parts = dateIso.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return dateIso;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayOfWeek = d.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    d.setDate(d.getDate() + diffToMonday);
    return `Wk ${formatIso(d)}`;
  }
  return dateIso;
}

export function computeAnalyticsReport(params: {
  leads: BusinessLead[];
  outreachActivities: OutreachActivityRecord[];
  followUps: FollowUpItem[];
  rangeKey: DateRangeKey;
  customStart?: string;
  customEnd?: string;
  granularity?: DiscoveryGranularity;
  referenceDate?: Date;
}): AnalyticsReportBundle {
  const {
    leads,
    outreachActivities,
    followUps,
    rangeKey,
    customStart = '',
    customEnd = '',
    granularity = 'day',
    referenceDate = new Date(),
  } = params;

  const window = resolveDateWindow(rangeKey, customStart, customEnd, referenceDate);
  const uniqueLeads = dedupeLeadsById(leads);
  const scopedLeads = uniqueLeads.filter((l) => isDateInWindow(l.dateAdded, window));
  const validLeadIdSet = new Set(uniqueLeads.map((l) => l.id));

  // Filter outreach activities by recorded contactDate within window and linked to valid unique businesses
  const scopedActivities = outreachActivities.filter(
    (a) => validLeadIdSet.has(a.leadId) && isDateInWindow(a.contactDate, window)
  );

  // Filter completed follow-ups within window
  const scopedCompletedFollowUps = followUps.filter(
    (f) =>
      validLeadIdSet.has(f.leadId) &&
      f.status === 'Completed' &&
      isDateInWindow(f.followUpDate, window)
  );

  // Unique contacted business IDs from recorded outreach activities in the selected window
  const contactedIdsFromActivities = new Set(scopedActivities.map((a) => a.leadId));
  const interestedIdsFromActivities = new Set(
    scopedActivities
      .filter((a) => a.outreachStatus === 'Interested')
      .map((a) => a.leadId)
  );
  const notInterestedIdsFromActivities = new Set(
    scopedActivities
      .filter((a) => a.outreachStatus === 'Not Interested')
      .map((a) => a.leadId)
  );
  const noResponseIdsFromActivities = new Set(
    scopedActivities
      .filter((a) => a.outreachStatus === 'No Response')
      .map((a) => a.leadId)
  );
  const convertedIdsFromActivities = new Set(
    scopedActivities
      .filter((a) => a.outreachStatus === 'Converted')
      .map((a) => a.leadId)
  );

  // Also check scopedLeads for status-based metrics without double-counting
  const contactedLeadsSet = new Set<string>();
  const interestedLeadsSet = new Set<string>();
  const convertedLeadsSet = new Set<string>();

  for (const lead of scopedLeads) {
    if (lead.outreachStatus !== 'Not Contacted' || contactedIdsFromActivities.has(lead.id)) {
      contactedLeadsSet.add(lead.id);
    }
    if (lead.outreachStatus === 'Interested') {
      interestedLeadsSet.add(lead.id);
    }
    if (lead.outreachStatus === 'Converted') {
      convertedLeadsSet.add(lead.id);
    }
  }
  contactedIdsFromActivities.forEach((id) => contactedLeadsSet.add(id));
  interestedIdsFromActivities.forEach((id) => interestedLeadsSet.add(id));
  convertedIdsFromActivities.forEach((id) => convertedLeadsSet.add(id));

  // Overview Totals
  const totalDiscovered = scopedLeads.length;
  const withoutWebsites = scopedLeads.filter((l) => l.websiteStatus === 'No Website').length;
  const withWebsites = scopedLeads.filter((l) => l.websiteStatus === 'Has Website').length;
  const unverified = scopedLeads.filter((l) => l.websiteStatus === 'Unknown').length;

  const overview: AnalyticsOverviewTotals = {
    totalDiscovered,
    withoutWebsites,
    withWebsites,
    unverified,
    contacted: contactedLeadsSet.size,
    interested: interestedLeadsSet.size,
    converted: convertedLeadsSet.size,
  };

  // Lead Discovery Line Series
  const trendMap = new Map<string, number>();
  for (const lead of scopedLeads) {
    const bucket = getBucketKey(lead.dateAdded, granularity);
    trendMap.set(bucket, (trendMap.get(bucket) ?? 0) + 1);
  }
  const discoverySeries: DiscoverySeriesPoint[] = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, discovered]) => ({ period, discovered }));

  // Website Opportunity Donut (only verified classifications, zero auto-inferred No Website)
  const websiteOpportunity: WebsiteOpportunityPoint[] = [
    {
      name: 'No Website',
      count: withoutWebsites,
      percentage: safePercent(withoutWebsites, totalDiscovered),
      color: '#0099ff',
    },
    {
      name: 'Has Website',
      count: withWebsites,
      percentage: safePercent(withWebsites, totalDiscovered),
      color: '#10b981',
    },
    {
      name: 'Unknown',
      count: unverified,
      percentage: safePercent(unverified, totalDiscovered),
      color: '#94a3b8',
    },
  ];

  // Sector Analytics (only categories present in actual records)
  const sectorMap = new Map<string, number>();
  for (const lead of scopedLeads) {
    const sector = lead.category?.trim();
    if (!sector) continue;
    sectorMap.set(sector, (sectorMap.get(sector) ?? 0) + 1);
  }
  const sectorTotals: SectorAnalyticsPoint[] = Array.from(sectorMap.entries())
    .map(([sector, count]) => ({ sector, count }))
    .sort((a, b) => b.count - a.count);

  // Outreach Analytics (strictly based on recorded outreach activities & completed follow-ups)
  const outreachTotals: OutreachAnalyticsTotals = {
    contacted: contactedIdsFromActivities.size,
    interested: interestedIdsFromActivities.size,
    notInterested: notInterestedIdsFromActivities.size,
    noResponse: noResponseIdsFromActivities.size,
    followUpsCompleted: scopedCompletedFollowUps.length,
    converted: convertedIdsFromActivities.size,
  };

  // Conversion Funnel (unique discovered businesses across progressive unique stages)
  const funnelContacted = scopedLeads.filter(
    (l) => l.outreachStatus !== 'Not Contacted' || contactedIdsFromActivities.has(l.id)
  ).length;
  const funnelInterested = scopedLeads.filter(
    (l) => l.outreachStatus === 'Interested' || l.outreachStatus === 'Converted'
  ).length;
  const funnelConverted = scopedLeads.filter((l) => l.outreachStatus === 'Converted').length;

  const funnelStages: FunnelStagePoint[] = [
    {
      stage: 'Businesses Discovered',
      count: totalDiscovered,
      rateFromDiscovered: totalDiscovered > 0 ? 100 : 0,
      definition: 'Unique businesses added in the selected date range.',
    },
    {
      stage: 'Contacted',
      count: funnelContacted,
      rateFromDiscovered: safePercent(funnelContacted, totalDiscovered),
      definition: 'Unique discovered businesses with recorded outreach or contacted status.',
    },
    {
      stage: 'Interested',
      count: funnelInterested,
      rateFromDiscovered: safePercent(funnelInterested, totalDiscovered),
      definition: 'Unique businesses with confirmed Interested or Converted progression.',
    },
    {
      stage: 'Converted',
      count: funnelConverted,
      rateFromDiscovered: safePercent(funnelConverted, totalDiscovered),
      definition: 'Unique businesses marked Converted.',
    },
  ];

  // Geographic Analytics (only real available location values)
  const geoMap = new Map<string, number>();
  for (const lead of scopedLeads) {
    const loc = lead.location?.trim();
    if (!loc) continue;
    geoMap.set(loc, (geoMap.get(loc) ?? 0) + 1);
  }
  const geographicTotals: GeographicAnalyticsPoint[] = Array.from(geoMap.entries())
    .map(([location, count]) => ({ location, count }))
    .sort((a, b) => b.count - a.count);

  // Employee Performance (only real assigned employees present on actual records)
  const empMap = new Map<
    string,
    {
      assignedLeadIds: Set<string>;
      contactedIds: Set<string>;
      interestedIds: Set<string>;
      convertedIds: Set<string>;
      followUpsCompleted: number;
    }
  >();

  for (const lead of scopedLeads) {
    const empName = lead.assignedEmployee?.trim();
    if (!empName) continue;
    const entry = empMap.get(empName) ?? {
      assignedLeadIds: new Set<string>(),
      contactedIds: new Set<string>(),
      interestedIds: new Set<string>(),
      convertedIds: new Set<string>(),
      followUpsCompleted: 0,
    };
    entry.assignedLeadIds.add(lead.id);
    if (lead.outreachStatus !== 'Not Contacted' || contactedIdsFromActivities.has(lead.id)) {
      entry.contactedIds.add(lead.id);
    }
    if (lead.outreachStatus === 'Interested') entry.interestedIds.add(lead.id);
    if (lead.outreachStatus === 'Converted') entry.convertedIds.add(lead.id);
    empMap.set(empName, entry);
  }

  for (const fu of scopedCompletedFollowUps) {
    const empName = fu.assignedEmployee?.trim();
    if (!empName || !empMap.has(empName)) continue;
    empMap.get(empName)!.followUpsCompleted += 1;
  }

  const employeePerformance: EmployeePerformanceRow[] = Array.from(empMap.entries()).map(
    ([employeeName, stats]) => ({
      employeeName,
      assignedLeads: stats.assignedLeadIds.size,
      businessesContacted: stats.contactedIds.size,
      interestedResponses: stats.interestedIds.size,
      convertedBusinesses: stats.convertedIds.size,
      followUpsCompleted: stats.followUpsCompleted,
    })
  );

  const hasAnyData =
    totalDiscovered > 0 || scopedActivities.length > 0 || scopedCompletedFollowUps.length > 0;

  return {
    window,
    overview,
    discoverySeries,
    websiteOpportunity,
    sectorTotals,
    outreachTotals,
    funnelStages,
    geographicTotals,
    employeePerformance,
    hasAnyData,
  };
}

function escapeCsvCell(value: string | number): string {
  const text = String(value).replace(/\r?\n/g, ' ');
  if (text.includes(',') || text.includes('"')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildAnalyticsReportCsv(report: AnalyticsReportBundle): string {
  const rows: (string | number)[][] = [
    ['Section', 'Metric / Category', 'Count', 'Percentage / Detail'],
    [
      'Date Range',
      report.window.label,
      `${report.window.startDate ?? 'Start'} to ${report.window.endDate ?? 'Present'}`,
      '',
    ],
    ['Business Discovery', 'Total Businesses Discovered', report.overview.totalDiscovered, ''],
    ['Business Discovery', 'Businesses Without Websites', report.overview.withoutWebsites, ''],
    ['Business Discovery', 'Businesses With Websites', report.overview.withWebsites, ''],
    ['Business Discovery', 'Unverified Businesses', report.overview.unverified, ''],
    ['Business Discovery', 'Leads Contacted', report.overview.contacted, ''],
    ['Business Discovery', 'Interested Businesses', report.overview.interested, ''],
    ['Business Discovery', 'Converted Businesses', report.overview.converted, ''],
  ];

  for (const item of report.websiteOpportunity) {
    rows.push(['Website Status', item.name, item.count, `${item.percentage}%`]);
  }

  for (const sec of report.sectorTotals) {
    rows.push(['Sector Totals', sec.sector, sec.count, '']);
  }

  rows.push(
    ['Outreach Totals', 'Contacted Businesses', report.outreachTotals.contacted, ''],
    ['Outreach Totals', 'Interested Businesses', report.outreachTotals.interested, ''],
    ['Outreach Totals', 'Not Interested Businesses', report.outreachTotals.notInterested, ''],
    ['Outreach Totals', 'No Response', report.outreachTotals.noResponse, ''],
    ['Outreach Totals', 'Follow-ups Completed', report.outreachTotals.followUpsCompleted, ''],
    ['Outreach Totals', 'Converted Businesses', report.outreachTotals.converted, '']
  );

  for (const stage of report.funnelStages) {
    rows.push([
      'Conversion Funnel',
      stage.stage,
      stage.count,
      `${stage.rateFromDiscovered}% of discovered`,
    ]);
  }

  for (const geo of report.geographicTotals) {
    rows.push(['Geographic Totals', geo.location, geo.count, '']);
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function downloadAnalyticsReportCsv(
  report: AnalyticsReportBundle,
  filename = 'leoaxis-analytics-report.csv'
): void {
  if (!report.hasAnyData) return;
  const csv = buildAnalyticsReportCsv(report);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
