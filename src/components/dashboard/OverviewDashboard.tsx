import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Calendar,
  Eye,
  FileUp,
  PieChart as PieIcon,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META, DATE_RANGE_OPTIONS } from '../../data/dashboardData';
import { DashboardMetric, DashboardNavId, DateRangeKey } from '../../types/dashboard';
import { OUTREACH_STATUS_OPTIONS } from '../../types/lead';
import { isDateInWindow, resolveDateWindow } from '../../utils/analyticsUtils';
import { getTodayIsoDate } from '../../utils/leadUtils';
import { ChartCard } from './ChartCard';
import { MetricCard } from './MetricCard';
import { PageHeader } from './PageHeader';
import { RecentActivity } from './RecentActivity';
import { RecentLeadsTable } from './RecentLeadsTable';

interface OverviewDashboardProps {
  globalSearch: string;
  onGoToBusinessSearch: () => void;
  onNavigate?: (nav: DashboardNavId) => void;
  onAddEmployee?: () => void;
  onInspectEmployee?: (employeeId: string) => void;
}

function ChartEmptyState({
  icon: Icon,
  message,
}: {
  icon: typeof BarChart3;
  message: string;
}) {
  return (
    <div className="h-full w-full rounded-xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-3 grid place-items-center h-10 w-10 rounded-xl bg-[#f1f5f9] text-[#64748b]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-[13.5px] font-semibold text-[#0d0d0d]">No chart data yet</p>
      <p className="mt-1 text-[12px] text-[#64748b] max-w-[260px]">{message}</p>
    </div>
  );
}

export function OverviewDashboard({
  globalSearch,
  onGoToBusinessSearch,
  onNavigate,
  onAddEmployee,
  onInspectEmployee,
}: OverviewDashboardProps) {
  const { leads, followUps, pdfImports, employees, isAdmin, currentUserName } =
    useLeadsWorkspace();
  const [dateRange, setDateRange] = useState<DateRangeKey>('last-30-days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const meta = DASHBOARD_NAV_META.overview;

  // Filter leads by selected date range using shared window resolver
  const scopedLeads = useMemo(() => {
    if (leads.length === 0) return [];
    const window = resolveDateWindow(dateRange, customStart, customEnd);
    return leads.filter((lead) => isDateInWindow(lead.dateAdded, window));
  }, [leads, dateRange, customStart, customEnd]);

  const metrics: DashboardMetric[] = useMemo(() => {
    const total = scopedLeads.length;
    const importedFromPdf = scopedLeads.filter((l) => Boolean(l.sourcePdfName)).length;
    const highPriority = scopedLeads.filter((l) => l.priority === 'High').length;
    const noWebsite = scopedLeads.filter((l) => l.websiteStatus === 'No Website').length;
    const contacted = scopedLeads.filter((l) => l.outreachStatus !== 'Not Contacted').length;
    const interested = scopedLeads.filter((l) => l.outreachStatus === 'Interested').length;
    const today = getTodayIsoDate();
    const followUpsDue = followUps.filter(
      (f) => f.status === 'Scheduled' && f.followUpDate <= today
    ).length;
    const converted = scopedLeads.filter((l) => l.outreachStatus === 'Converted').length;

    const emptyHint = total === 0 ? 'No records yet' : `${total} total in range`;

    return [
      {
        id: 'total-businesses',
        label: 'Total Leads',
        value: total,
        statusNote: emptyHint,
        tooltip: 'Total actual business records stored in your workspace.',
      },
      {
        id: 'pdf-imported',
        label: 'Imported from PDFs',
        value: importedFromPdf,
        statusNote:
          pdfImports.length === 0
            ? 'No PDF batches yet'
            : `${pdfImports.length} PDF batch${pdfImports.length === 1 ? '' : 'es'}`,
        tooltip: 'Businesses imported cleanly after PDF extraction review.',
      },
      {
        id: 'high-priority',
        label: 'High-Priority Leads',
        value: highPriority,
        statusNote: total === 0 ? 'No records yet' : 'Confirmed opportunities',
        tooltip: 'High-priority leads identified for outreach.',
      },
      {
        id: 'no-website',
        label: 'No Website (Verified)',
        value: noWebsite,
        statusNote: total === 0 ? 'No records yet' : 'Verified without website',
        tooltip: 'Businesses reliably verified to have no website.',
      },
      {
        id: 'contacted',
        label: 'Contacted',
        value: contacted,
        statusNote: total === 0 ? 'No records yet' : 'Outreach initiated',
        tooltip: 'Leads with outreach logged beyond Not Contacted.',
      },
      {
        id: 'interested',
        label: 'Interested',
        value: interested,
        statusNote: total === 0 ? 'No records yet' : 'Positive prospect response',
        tooltip: 'Businesses marked as Interested.',
      },
      {
        id: 'followups-due',
        label: 'Follow-ups Due',
        value: followUpsDue,
        statusNote: followUpsDue === 0 ? 'No overdue follow-ups' : 'Scheduled today or earlier',
        tooltip: 'Active scheduled follow-ups due on or before today.',
      },
      {
        id: 'converted',
        label: 'Converted',
        value: converted,
        statusNote: total === 0 ? 'No records yet' : 'Confirmed conversions',
        tooltip: 'Businesses marked as Converted.',
      },
    ];
  }, [scopedLeads, followUps, pdfImports.length]);

  const discoveryTrend = useMemo(() => {
    const map = new Map<string, { period: string; discovered: number; noWebsite: number }>();
    scopedLeads.forEach((lead) => {
      const existing = map.get(lead.dateAdded) ?? {
        period: lead.dateAdded,
        discovered: 0,
        noWebsite: 0,
      };
      existing.discovered += 1;
      if (lead.websiteStatus === 'No Website') existing.noWebsite += 1;
      map.set(lead.dateAdded, existing);
    });
    return Array.from(map.values()).sort((a, b) => a.period.localeCompare(b.period));
  }, [scopedLeads]);

  const websiteDistribution = useMemo(() => {
    const noWeb = scopedLeads.filter((l) => l.websiteStatus === 'No Website').length;
    const hasWeb = scopedLeads.filter((l) => l.websiteStatus === 'Has Website').length;
    const unknown = scopedLeads.filter((l) => l.websiteStatus === 'Unknown').length;
    return [
      { name: 'No Website', value: noWeb, color: '#0099ff' },
      { name: 'Has Website', value: hasWeb, color: '#10b981' },
      { name: 'Unknown', value: unknown, color: '#94a3b8' },
    ];
  }, [scopedLeads]);

  const sectorBreakdown = useMemo(() => {
    const map = new Map<string, { sector: string; leads: number; opportunity: number }>();
    scopedLeads.forEach((lead) => {
      const entry = map.get(lead.category) ?? { sector: lead.category, leads: 0, opportunity: 0 };
      entry.leads += 1;
      if (lead.websiteStatus === 'No Website') entry.opportunity += 1;
      map.set(lead.category, entry);
    });
    return Array.from(map.values());
  }, [scopedLeads]);

  const outreachPerformance = useMemo(() => {
    return OUTREACH_STATUS_OPTIONS.map((stage) => ({
      stage,
      count: scopedLeads.filter((l) => l.outreachStatus === stage).length,
    }));
  }, [scopedLeads]);

  const hasData = scopedLeads.length > 0;

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title={isAdmin ? meta.title : `${currentUserName} • Client Overview`}
        subtitle={
          isAdmin
            ? meta.description
            : 'Real-time overview of business clients assigned to you, follow-ups due, and outreach progress.'
        }
        actions={
          <div className="flex flex-col items-start lg:items-end gap-2">
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                {onAddEmployee && (
                  <button
                    type="button"
                    onClick={onAddEmployee}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Employee</span>
                  </button>
                )}
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('pdf-import')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f4f6f8] px-4 py-1.5 text-[12px] font-semibold text-[#0d0d0d] cursor-pointer"
                  >
                    <FileUp className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    <span>Upload PDF</span>
                  </button>
                )}
              </div>
            )}
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#e3e3e3] bg-white p-1 shadow-xs"
              role="group"
              aria-label="Select dashboard date range"
            >
              {DATE_RANGE_OPTIONS.map((option) => {
                const active = dateRange === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setDateRange(option.key)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0d0d0d] text-white shadow-xs'
                        : 'text-[#575757] hover:bg-[#f4f6f8] hover:text-[#0d0d0d]'
                    }`}
                  >
                    {option.key === 'custom' && (
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>

            {dateRange === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e3e3e3] bg-white px-3 py-1.5 text-[12px]">
                <label className="flex items-center gap-1.5 text-[#575757]">
                  <span>From</span>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="rounded-lg border border-[#e3e3e3] px-2 py-0.5 text-[#0d0d0d]"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-[#575757]">
                  <span>To</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="rounded-lg border border-[#e3e3e3] px-2 py-0.5 text-[#0d0d0d]"
                  />
                </label>
              </div>
            )}
          </div>
        }
      />

      {/* 8 KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => (
          <MetricCard key={metric.id} metric={metric} index={index} />
        ))}
      </div>

      {/* Admin Team Activity & Employee Quick Inspector */}
      {isAdmin && (
        <section className="rounded-3xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="grid place-items-center h-9 w-9 rounded-xl bg-[#0099ff]/10 text-[#0077ff]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                  Employee Team &amp; Live Progress
                </h2>
                <p className="text-[12px] text-[#575757]">
                  Click any employee profile to view their entire assigned leads, outreach logs, and follow-ups live.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('employees')}
                  className="rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f4f6f8] px-3.5 py-1.5 text-[12px] font-semibold text-[#0d0d0d] cursor-pointer"
                >
                  Manage Employees ({employees.length})
                </button>
              )}
              {onAddEmployee && (
                <button
                  type="button"
                  onClick={onAddEmployee}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Employee</span>
                </button>
              )}
            </div>
          </div>

          {employees.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] p-5 text-center text-[13px] text-[#575757]">
              No employee profiles created yet. Click <strong>Add Employee</strong> to create credentials and assign business leads.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {employees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => onInspectEmployee?.(emp.id)}
                  className="text-left rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] hover:bg-white hover:border-[#0099ff]/50 p-4 transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[14px] text-[#0d0d0d] truncate group-hover:text-[#0077ff]">
                        {emp.name}
                      </p>
                      <p className="text-[11.5px] text-[#575757] truncate">{emp.email}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3e3e3] px-2.5 py-1 text-[11px] font-semibold text-[#0d0d0d] group-hover:border-[#0099ff] group-hover:text-[#0077ff]">
                      <Eye className="h-3 w-3" />
                      <span>Open</span>
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center text-[11px]">
                    <div className="rounded-lg bg-white border border-[#ececec] py-1.5">
                      <div className="font-bold text-[#0d0d0d]">{emp.stats.assignedLeadsCount}</div>
                      <div className="text-[#64748b]">Clients</div>
                    </div>
                    <div className="rounded-lg bg-white border border-[#ececec] py-1.5">
                      <div className="font-bold text-indigo-600">{emp.stats.contactedCount}</div>
                      <div className="text-[#64748b]">Contacted</div>
                    </div>
                    <div className="rounded-lg bg-white border border-[#ececec] py-1.5">
                      <div className="font-bold text-[#0099ff]">{emp.stats.interestedCount}</div>
                      <div className="text-[#64748b]">Interested</div>
                    </div>
                    <div className="rounded-lg bg-white border border-[#ececec] py-1.5">
                      <div className="font-bold text-emerald-600">{emp.stats.convertedCount}</div>
                      <div className="text-[#64748b]">Converted</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4 Recharts Data Visualizations (or clean empty states when no records exist) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Lead Discovery Trend"
          subtitle="Discovered businesses vs. prospects without a website"
        >
          {!hasData ? (
            <ChartEmptyState
              icon={TrendingUp}
              message="Run a business search to see daily discovery trends."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={discoveryTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                <XAxis
                  dataKey="period"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="discovered"
                  name="Total Discovered"
                  stroke="#0099ff"
                  strokeWidth={2.5}
                  fill="#0099ff"
                  fillOpacity={0.14}
                />
                <Area
                  type="monotone"
                  dataKey="noWebsite"
                  name="No Website"
                  stroke="#f59e0b"
                  strokeWidth={2.2}
                  fill="#f59e0b"
                  fillOpacity={0.1}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Website Availability"
          subtitle="Breakdown of website status across discovered leads"
        >
          {!hasData ? (
            <ChartEmptyState
              icon={PieIcon}
              message="Website availability distribution will appear once leads are added."
            />
          ) : (
            <div className="h-full flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-[60%] h-[200px] sm:h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={websiteDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {websiteDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display-leo text-[22px] font-bold text-[#0d0d0d] leading-none">
                    {scopedLeads.length}
                  </span>
                  <span className="mt-1 text-[11px] text-[#64748b]">Total leads</span>
                </div>
              </div>

              <div className="w-full sm:w-[40%] space-y-2.5">
                {websiteDistribution.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-xl border border-[#ececec] bg-[#f9fafb] px-3 py-2 text-[12.5px]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-[#0d0d0d]">{item.name}</span>
                    </div>
                    <span className="font-semibold text-[#575757] tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Leads by Business Sector"
          subtitle="Discovered volume and website opportunity count by category"
        >
          {!hasData ? (
            <ChartEmptyState
              icon={BarChart3}
              message="Sector breakdowns will render when discovered businesses are available."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sectorBreakdown} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                <XAxis
                  dataKey="sector"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar dataKey="leads" name="Total Leads" fill="#0d0d0d" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="opportunity"
                  name="No Website"
                  fill="#0099ff"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Outreach Performance"
          subtitle="Progression across outreach pipeline stages"
        >
          {!hasData ? (
            <ChartEmptyState
              icon={BarChart3}
              message="Outreach funnel metrics will appear as prospects are contacted."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={outreachPerformance}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar dataKey="count" name="Leads" fill="#0099ff" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Recent Activity + Recent Leads Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-4">
          <RecentActivity />
        </div>
        <div className="xl:col-span-8 min-w-0">
          <RecentLeadsTable
            externalSearch={globalSearch}
            onGoToBusinessSearch={onGoToBusinessSearch}
          />
        </div>
      </div>
    </div>
  );
}
