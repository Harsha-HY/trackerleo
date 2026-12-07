import { ArrowRight } from 'lucide-react';
import { FunnelStagePoint } from '../../utils/analyticsUtils';

interface ConversionFunnelCardProps {
  stages: FunnelStagePoint[];
}

export function ConversionFunnelCard({ stages }: ConversionFunnelCardProps) {
  const maxCount = Math.max(...stages.map((s) => s.count), 1);

  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
            Conversion Funnel
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[#575757]">
            Unique business progression: Discovered → Contacted → Interested → Converted
          </p>
        </div>
        <span className="rounded-full bg-[#f4f6f8] border border-[#e3e3e3] px-2.5 py-0.5 text-[10.5px] font-medium text-[#575757]">
          Unique IDs &bull; No double counting
        </span>
      </div>

      {/* Stage Flow Pill Summary */}
      <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#575757]">
        {stages.map((stage, idx) => (
          <div key={stage.stage} className="inline-flex items-center gap-2">
            <span className="rounded-full border border-[#e3e3e3] bg-[#f9fafb] px-3 py-1 text-[#0d0d0d]">
              {stage.stage}: <strong className="tabular-nums">{stage.count}</strong>
            </span>
            {idx < stages.length - 1 && (
              <ArrowRight className="h-3.5 w-3.5 text-[#94a3b8]" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>

      {/* Visual Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stages.map((stage, idx) => {
          const widthPct = stage.count === 0 ? 0 : Math.max(8, (stage.count / maxCount) * 100);
          const barColor =
            idx === 0
              ? 'bg-[#0d0d0d]'
              : idx === 1
                ? 'bg-[#0099ff]'
                : idx === 2
                  ? 'bg-sky-400'
                  : 'bg-emerald-500';

          return (
            <div
              key={stage.stage}
              className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                    Stage 0{idx + 1}
                  </span>
                  <span className="rounded-full bg-white border border-[#e3e3e3] px-2 py-0.5 text-[11px] font-semibold text-[#0d0d0d] tabular-nums">
                    {stage.rateFromDiscovered}%
                  </span>
                </div>
                <p className="mt-1.5 font-display-leo text-[15px] font-semibold text-[#0d0d0d]">
                  {stage.stage}
                </p>
                <p className="mt-2 font-display-leo text-[28px] font-bold text-[#0d0d0d] tabular-nums leading-none">
                  {stage.count}
                </p>
              </div>

              <div className="space-y-2">
                <div className="h-2.5 w-full rounded-full bg-[#e5e7eb] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <p className="text-[11.5px] text-[#575757] leading-snug">{stage.definition}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
