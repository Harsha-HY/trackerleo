import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileUp,
  Globe,
  Info,
  MessageSquare,
  Sparkles,
  Star,
} from 'lucide-react';
import { DashboardMetric } from '../../types/dashboard';

const METRIC_ICONS: Record<DashboardMetric['id'], typeof Building2> = {
  'total-businesses': Building2,
  'pdf-imported': FileUp,
  'high-priority': Star,
  'no-website': Globe,
  'with-website': CheckCircle2,
  contacted: MessageSquare,
  interested: Sparkles,
  'followups-due': CalendarClock,
  converted: Award,
};

const METRIC_ACCENTS: Record<
  DashboardMetric['id'],
  { iconBg: string; iconColor: string }
> = {
  'total-businesses': {
    iconBg: 'bg-[#0099ff]/10',
    iconColor: 'text-[#0099ff]',
  },
  'pdf-imported': {
    iconBg: 'bg-sky-500/10',
    iconColor: 'text-sky-600',
  },
  'high-priority': {
    iconBg: 'bg-violet-500/10',
    iconColor: 'text-violet-600',
  },
  'no-website': {
    iconBg: 'bg-amber-500/10',
    iconColor: 'text-amber-600',
  },
  'with-website': {
    iconBg: 'bg-emerald-500/10',
    iconColor: 'text-emerald-600',
  },
  contacted: {
    iconBg: 'bg-indigo-500/10',
    iconColor: 'text-indigo-600',
  },
  interested: {
    iconBg: 'bg-sky-500/10',
    iconColor: 'text-sky-600',
  },
  'followups-due': {
    iconBg: 'bg-rose-500/10',
    iconColor: 'text-rose-600',
  },
  converted: {
    iconBg: 'bg-teal-500/10',
    iconColor: 'text-teal-600',
  },
};

export function MetricCard({
  metric,
  index,
}: {
  metric: DashboardMetric;
  index: number;
}) {
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const Icon = METRIC_ICONS[metric.id];
  const accent = METRIC_ACCENTS[metric.id];

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04 }}
      className="relative rounded-2xl border border-[#e3e3e3] bg-white p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] hover:border-[#0099ff]/40 hover:shadow-[0_14px_30px_-14px_rgba(0,153,255,0.16)] transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`grid place-items-center h-9 w-9 rounded-xl ${accent.iconBg} ${accent.iconColor}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-[13px] font-medium text-[#575757] leading-tight">
            {metric.label}
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            onMouseEnter={() => setTooltipVisible(true)}
            onMouseLeave={() => setTooltipVisible(false)}
            onFocus={() => setTooltipVisible(true)}
            onBlur={() => setTooltipVisible(false)}
            onClick={() => setTooltipVisible((prev) => !prev)}
            aria-label={`Explain ${metric.label} metric`}
            className="grid place-items-center h-6 w-6 rounded-full text-[#94a3b8] hover:text-[#0099ff] hover:bg-[#f1f5f9] transition-colors cursor-pointer"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {tooltipVisible && (
            <div
              role="tooltip"
              className="absolute right-0 top-full mt-1.5 z-30 w-56 rounded-xl bg-[#0d0d0d] px-3 py-2 text-[11.5px] leading-relaxed text-white shadow-xl"
            >
              {metric.tooltip}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="font-display-leo text-[28px] font-bold tracking-tight text-[#0d0d0d] tabular-nums leading-none">
            {metric.value.toLocaleString()}
          </p>
          <p className="mt-2.5 text-[11.5px] text-[#737373]">{metric.statusNote}</p>
        </div>
      </div>
    </motion.article>
  );
}
