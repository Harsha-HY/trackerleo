import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  Globe,
  HelpCircle,
  MapPin,
  MessageSquare,
  PieChart as PieIcon,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META, DATE_RANGE_OPTIONS } from '../../data/dashboardData';
import { DateRangeKey } from '../../types/dashboard';
import {
  computeAnalyticsReport,
  DiscoveryGranularity,
  downloadAnalyticsReportCsv,
} from '../../utils/analyticsUtils';
import { AnalyticsEmptyState } from './AnalyticsEmptyState';
import { ChartCard } from './ChartCard';
import { ConversionFunnelCard } from './ConversionFunnelCard';
import { PageHeader } from './PageHeader';

export function AnalyticsPanel() {
  const { leads, outreachActivities, followUps } = useLeadsWorkspace();
  const [rangeKey, setRangeKey] = useState<DateRangeKey>('last-30-days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [granularity, setGranularity] = useState<DiscoveryGranularity>('day');

  const meta = DASHBOARD_NAV_META.analytics;

  const report = useMemo(
    () =>
      computeAnalyticsReport({
        leads,
        outreachActivities,
        followUps,
        rangeKey,
        customStart,
        customEnd,
        granularity,
      }),
    [leads, outreachActivities, followUps, rangeKey, customStart, customEnd, granularity]
  );

  const overviewCards = [
    {
      label: 'Total Businesses Discovered',
      value: report.overview.totalDiscovered,
      icon: Building2,
      tone: 'text-[#0d0d0d]',
    },
    {
      label: 'Businesses Without Websites',
      value: report.overview.withoutWebsites,
      icon: Globe,
      tone: 'text-amber-600',
    },
    {
      label: 'Businesses With Websites',
      value: report.overview.withWebsites,
      icon: CheckCircle2,
      tone: 'text-emerald-600',
    },
    {
      label: 'Unverified Businesses',
      value: report.overview.unverified,
      icon: HelpCircle,
      tone: 'text-slate-600',
    },
    {
      label: 'Leads Contacted',
      value: report.overview.contacted,
      icon: MessageSquare,
      tone: 'text-indigo-600',
    },
    {
      label: 'Interested Businesses',
      value: report.overview.interested,
      icon: Sparkles,
      tone: 'text-[#0099ff]',
    },
    {
      label: 'Converted Businesses',
      value: report.overview.converted,
      icon: Award,
      tone: 'text-teal-600',
    },
  ];

  const outreachChartData = [
    { metric: 'Contacted', count: report.outreachTotals.contacted, color: '#6366f1' },
    { metric: 'Interested', count: report.outreachTotals.interested, color: '#0099ff' },
    { metric: 'Not Interested', count: report.outreachTotals.notInterested, color: '#f43f5e' },
    { metric: 'No Response', count: report.outreachTotals.noResponse, color: '#f59e0b' },
    {
      metric: 'Follow-ups Done',
      count: report.outreachTotals.followUpsCompleted,
      color: '#8b5cf6',
    },
    { metric: 'Converted', count: report.outreachTotals.converted, color: '#10b981' },
  ];

  const hasOutreachActivityData = outreachChartData.some((item) => item.count > 0);

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Header + Date Filter + Report Export */}
      <PageHeader
        title={meta.title}
        subtitle={meta.description}
        actions={
          <div className="flex flex-col items-start lg:items-end gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#e3e3e3] bg-white p-1 shadow-xs"
                role="group"
                aria-label="Select analytics date range"
              >
                {DATE_RANGE_OPTIONS.map((option) => {
                  const active = rangeKey === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setRangeKey(option.key)}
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

              <button
                type="button"
                disabled={!report.hasAnyData}
                title={
                  report.hasAnyData
                    ? 'Export actual analytics summary to CSV'
                    : 'Export disabled: no analytics data available in the selected range.'
                }
                onClick={() => downloadAnalyticsReportCsv(report)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-semibold transition-colors ${
                  report.hasAnyData
                    ? 'bg-[#0099ff] hover:bg-[#0077ff] text-white cursor-pointer'
                    : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
                }`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export Report CSV</span>
              </button>
            </div>

            {!report.hasAnyData && (
              <p className="text-[11.5px] text-[#64748b]">
                Report export is disabled because there is no business or outreach data in the
                selected date range.
              </p>
            )}

            {rangeKey === 'custom' && (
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

      {/* 7 Overview Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        {overviewCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[#e3e3e3] bg-white p-4 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2 text-[#575757]">
                <span className="text-[11.5px] font-medium leading-snug">{card.label}</span>
                <Icon className="h-4 w-4 text-[#0099ff] shrink-0" aria-hidden="true" />
              </div>
              <p
                className={`mt-3 font-display-leo text-[26px] font-bold tracking-tight tabular-nums leading-none ${card.tone}`}
              >
                {card.value.toLocaleString()}
              </p>
            </div>
          );
        })}
      </div>

      {/* Lead Discovery Line Chart + Website Opportunity Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] flex flex-col h-full">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
              <div>
                <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                  Lead Discovery Over Time
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#575757]">
                  Unique businesses discovered by record creation date
                </p>
              </div>

              <div
                className="inline-flex rounded-xl border border-[#e3e3e3] bg-[#f8fafc] p-0.5"
                role="group"
                aria-label="Group discovery trend by day, week, or month"
              >
                {(['day', 'week', 'month'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium capitalize transition-colors cursor-pointer ${
                      granularity === g
                        ? 'bg-[#0d0d0d] text-white'
                        : 'text-[#575757] hover:text-[#0d0d0d]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full h-[260px] min-w-0">
              {report.discoverySeries.length === 0 ? (
                <AnalyticsEmptyState
                  icon={TrendingUp}
                  message="No businesses discovered in this date range yet."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={report.discoverySeries}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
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
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0d0d0d',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="discovered"
                      name="Businesses Discovered"
                      stroke="#0099ff"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#0099ff' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>

        <div className="lg:col-span-5">
          <ChartCard
            title="Website Opportunity Breakdown"
            subtitle="Verified website availability across discovered businesses"
          >
            {report.overview.totalDiscovered === 0 ? (
              <AnalyticsEmptyState
                icon={PieIcon}
                message="Website status breakdown will appear once verified business records exist."
              />
            ) : (
              <div className="h-full flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-[55%] h-[190px] sm:h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.websiteOpportunity}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {report.websiteOpportunity.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [
                          `${value ?? 0} businesses`,
                          String(name ?? ''),
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-display-leo text-[22px] font-bold text-[#0d0d0d] leading-none">
                      {report.overview.totalDiscovered}
                    </span>
                    <span className="mt-1 text-[11px] text-[#64748b]">Total</span>
                  </div>
                </div>

                <div className="w-full sm:w-[45%] space-y-2">
                  {report.websiteOpportunity.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-xl border border-[#ececec] bg-[#f9fafb] px-3 py-2 text-[12px]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-medium text-[#0d0d0d]">{item.name}</span>
                      </div>
                      <span className="font-semibold text-[#575757] tabular-nums">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ChartCard>
        </div>
      </div>

      {/* Business Sector Analytics + Outreach Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Businesses by Sector"
          subtitle="Categories present in actual discovered records"
        >
          {report.sectorTotals.length === 0 ? (
            <AnalyticsEmptyState
              icon={BarChart3}
              message="No sector categories recorded in the selected date range."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={report.sectorTotals}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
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
                <Bar dataKey="count" name="Businesses" fill="#0d0d0d" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Outreach Activity Analytics"
          subtitle="Recorded outreach outcomes and completed follow-ups"
        >
          {!hasOutreachActivityData ? (
            <AnalyticsEmptyState
              icon={MessageSquare}
              message="No outreach activities or completed follow-ups recorded in this range."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={outreachChartData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                <XAxis
                  dataKey="metric"
                  tick={{ fontSize: 11, fill: '#64748b' }}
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
                <Bar dataKey="count" name="Unique Records" radius={[8, 8, 0, 0]}>
                  {outreachChartData.map((entry) => (
                    <Cell key={entry.metric} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Conversion Funnel */}
      <ConversionFunnelCard stages={report.funnelStages} />

      {/* Geographic Analytics + Employee Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5">
          <ChartCard
            title="Geographic Distribution"
            subtitle="Businesses grouped by available city or location"
          >
            {report.geographicTotals.length === 0 ? (
              <AnalyticsEmptyState
                icon={MapPin}
                message="Geographic breakdown will appear once businesses with location data are recorded."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={report.geographicTotals}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="location"
                    width={96}
                    tick={{ fontSize: 12, fill: '#0d0d0d' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Businesses"
                    fill="#0099ff"
                    radius={[0, 8, 8, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>

        <div className="lg:col-span-7">
          <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] h-full flex flex-col">
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                  Employee Performance
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#575757]">
                  Outreach and conversion activity per assigned team member
                </p>
              </div>
              <span className="rounded-full bg-[#f4f6f8] border border-[#e3e3e3] px-2.5 py-0.5 text-[10.5px] font-medium text-[#575757]">
                Assigned Accounts
              </span>
            </div>

            {report.employeePerformance.length === 0 ? (
              <AnalyticsEmptyState
                icon={Users}
                title="Employee performance unavailable"
                message="Employee analytics will be available after employee accounts and lead assignments are configured."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse">
                  <thead>
                    <tr className="border-y border-[#ececec] bg-[#fafbfc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                      <th className="py-3 px-3">Employee Name</th>
                      <th className="py-3 px-3 text-right">Assigned</th>
                      <th className="py-3 px-3 text-right">Contacted</th>
                      <th className="py-3 px-3 text-right">Interested</th>
                      <th className="py-3 px-3 text-right">Converted</th>
                      <th className="py-3 px-3 text-right">Follow-ups Done</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f3f5] text-[13px]">
                    {report.employeePerformance.map((row) => (
                      <tr key={row.employeeName} className="hover:bg-[#f8fbff]">
                        <td className="py-3 px-3 font-semibold text-[#0d0d0d]">
                          {row.employeeName}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#575757]">
                          {row.assignedLeads}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#575757]">
                          {row.businessesContacted}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#0077ff] font-medium">
                          {row.interestedResponses}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-emerald-600 font-semibold">
                          {row.convertedBusinesses}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums text-[#575757]">
                          {row.followUpsCompleted}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
