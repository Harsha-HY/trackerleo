import { useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  BarChart2,
  CheckCircle2,
  Globe,
  Info,
  MessageSquare,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLeadsWorkspace } from '../context/LeadsContext';
import { LeadWebsiteStatus } from '../types/lead';

export function ProductPreviewSection() {
  const { leads } = useLeadsWorkspace();
  const [statusFilter, setStatusFilter] = useState<'All' | LeadWebsiteStatus>('All');

  const cardRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 120, damping: 24 });
  const springY = useSpring(pointerY, { stiffness: 120, damping: 24 });

  const tiltX = useTransform(springY, [-0.5, 0.5], [3.5, -3.5]);
  const tiltY = useTransform(springX, [-0.5, 0.5], [-4, 4]);

  const totalDiscovered = leads.length;
  const withoutWebsites = leads.filter((l) => l.websiteStatus === 'No Website').length;
  const withWebsites = leads.filter((l) => l.websiteStatus === 'Has Website').length;
  const contacted = leads.filter((l) => l.outreachStatus !== 'Not Contacted').length;
  const interested = leads.filter((l) => l.outreachStatus === 'Interested').length;

  const filteredLeads =
    statusFilter === 'All'
      ? leads
      : leads.filter((lead) => lead.websiteStatus === statusFilter);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const metrics = [
    { label: 'Total Leads Discovered', value: totalDiscovered, icon: Users, accent: 'text-white' },
    { label: 'Without Websites', value: withoutWebsites, icon: Globe, accent: 'text-amber-300' },
    { label: 'With Websites', value: withWebsites, icon: CheckCircle2, accent: 'text-emerald-300' },
    { label: 'Contacted Leads', value: contacted, icon: MessageSquare, accent: 'text-sky-300' },
    { label: 'Interested Leads', value: interested, icon: Sparkles, accent: 'text-[#0099ff]' },
  ];

  // Build real sector breakdown if leads exist
  const sectorMap = new Map<string, { total: number; contacted: number }>();
  leads.forEach((lead) => {
    const prev = sectorMap.get(lead.category) ?? { total: 0, contacted: 0 };
    sectorMap.set(lead.category, {
      total: prev.total + 1,
      contacted: prev.contacted + (lead.outreachStatus !== 'Not Contacted' ? 1 : 0),
    });
  });
  const chartRows = Array.from(sectorMap.entries()).slice(0, 5);
  const maxChartValue = Math.max(...chartRows.map(([, v]) => v.total), 1);

  return (
    <section id="preview" className="relative py-20 sm:py-28 px-4 sm:px-6 bg-[#f1f1f1]">
      <div className="mx-auto max-w-[1240px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className="text-center max-w-[780px] mx-auto mb-12"
        >
          <div className="inline-flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#0099ff] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
            <span className="text-[#0d0d0d]">Interactive Workspace Preview</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
          </div>
          <h2 className="font-display-leo text-[32px] sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0d0d0d]">
            Inside the{' '}
            <span className="font-serif-accent text-[#0099ff] text-[1.12em]">
              Lead Intelligence
            </span>{' '}
            Dashboard
          </h2>
          <p className="mt-4 text-[16px] sm:text-[17px] text-[#575757]">
            Explore how search queries, website opportunity detection and outreach tracking come
            together in one clean interface.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#d4d4d8] bg-white px-3.5 py-1 text-[12px] font-medium text-[#575757]">
            <Info className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
            <span>Live workspace state &bull; Zero fabricated records</span>
          </div>
        </motion.div>

        {/* 3D Tilt Dashboard Frame */}
        <div
          ref={cardRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="perspective-scene"
        >
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.65 }}
            style={shouldReduceMotion ? undefined : { rotateX: tiltX, rotateY: tiltY }}
            className="rounded-[30px] bg-[#0d0d0d] text-white border border-white/15 shadow-[0_36px_95px_-28px_rgba(0,0,0,0.6)] overflow-hidden"
          >
            {/* Window Chrome Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
                </div>
                <span className="text-[12px] font-medium text-white/60">
                  LeoAxis Smart Lead Workspace
                </span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] border border-white/10 px-3.5 py-1.5 text-[12px] text-white/75">
                <Search className="h-3 w-3 text-[#0099ff]" aria-hidden="true" />
                <span>Ready for business discovery</span>
              </div>
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              {/* 5 Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {metrics.map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <div
                      key={metric.label}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                    >
                      <div className="flex items-center justify-between text-white/55">
                        <span className="text-[11px] font-medium leading-tight">
                          {metric.label}
                        </span>
                        <Icon className="h-3.5 w-3.5 text-[#0099ff] shrink-0" aria-hidden="true" />
                      </div>
                      <p
                        className={`mt-2.5 font-display-leo text-[26px] sm:text-[30px] font-bold tracking-tight tabular-nums ${metric.accent}`}
                      >
                        {metric.value}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/40">Actual workspace count</p>
                    </div>
                  );
                })}
              </div>

              {/* Chart + Lead Table Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Analytics Panel */}
                <div className="lg:col-span-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[13px] font-semibold text-white">
                          Discovery vs. Contacted
                        </p>
                        <p className="text-[11px] text-white/50">Category breakdown</p>
                      </div>
                      <BarChart2 className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
                    </div>

                    {chartRows.length === 0 ? (
                      <div className="mt-8 mb-4 rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center">
                        <p className="text-[12.5px] font-medium text-white/75">
                          No analytics data yet
                        </p>
                        <p className="mt-1 text-[11px] text-white/45">
                          Discovered business records will populate this chart automatically.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-6 space-y-3.5">
                        {chartRows.map(([category, counts]) => (
                          <div key={category} className="space-y-1.5">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="text-white/80 font-medium">{category}</span>
                              <span className="text-white/55">
                                {counts.contacted}/{counts.total}
                              </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden relative">
                              <div
                                className="h-full rounded-full bg-white/25"
                                style={{ width: `${(counts.total / maxChartValue) * 100}%` }}
                              />
                              <div
                                className="absolute inset-y-0 left-0 rounded-full bg-[#0099ff]"
                                style={{ width: `${(counts.contacted / maxChartValue) * 100}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-3.5 border-t border-white/10 flex items-center gap-4 text-[11px] text-white/60">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-white/30" />
                      Discovered
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#0099ff]" />
                      Contacted
                    </span>
                  </div>
                </div>

                {/* Workspace Lead Table */}
                <div className="lg:col-span-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <p className="text-[13px] font-semibold text-white">Business Leads</p>
                      <p className="text-[11px] text-white/50">
                        Filter by website availability status
                      </p>
                    </div>

                    <div
                      className="flex flex-wrap gap-1.5"
                      role="group"
                      aria-label="Filter leads by website status"
                    >
                      {(['All', 'No Website', 'Has Website', 'Unknown'] as const).map(
                        (filter) => (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setStatusFilter(filter)}
                            className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              statusFilter === filter
                                ? 'bg-white text-[#0d0d0d]'
                                : 'bg-white/[0.06] text-white/70 hover:bg-white/[0.12]'
                            }`}
                          >
                            {filter}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {filteredLeads.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] py-12 px-4 text-center">
                      <p className="text-[14px] font-semibold text-white">
                        No business leads yet
                      </p>
                      <p className="mt-1 text-[12px] text-white/55 max-w-[380px] mx-auto">
                        Open the workspace dashboard to search for prospects and track website
                        opportunities.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-white/45">
                            <th className="py-2.5 pr-3 font-medium">Business</th>
                            <th className="py-2.5 px-3 font-medium">Location</th>
                            <th className="py-2.5 px-3 font-medium">Website Status</th>
                            <th className="py-2.5 pl-3 font-medium text-right">Outreach</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.07] text-[13px]">
                          {filteredLeads.slice(0, 5).map((lead) => (
                            <tr key={lead.id} className="hover:bg-white/[0.03] transition-colors">
                              <td className="py-3 pr-3 font-medium text-white">
                                {lead.businessName}
                              </td>
                              <td className="py-3 px-3 text-white/70">{lead.location}</td>
                              <td className="py-3 px-3 text-white/80">{lead.websiteStatus}</td>
                              <td className="py-3 pl-3 text-right text-sky-300">
                                {lead.outreachStatus}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
