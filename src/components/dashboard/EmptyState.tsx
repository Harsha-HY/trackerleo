import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  Building2,
  FileSpreadsheet,
  FileUp,
  MessageSquareText,
  Search,
  Settings,
  Sparkles,
  Star,
} from 'lucide-react';
import { DashboardNavId } from '../../types/dashboard';
import { PageHeader } from './PageHeader';

interface EmptyStateProps {
  sectionId: Exclude<DashboardNavId, 'overview' | 'all-leads'>;
  title: string;
  description: string;
  onReturnOverview: () => void;
}

const SECTION_CONFIG: Record<
  Exclude<DashboardNavId, 'overview' | 'all-leads'>,
  {
    icon: typeof Building2;
    highlights: string[];
    stageLabel: string;
  }
> = {
  'pdf-import': {
    icon: FileUp,
    stageLabel: 'AI PDF Pipeline Ready',
    highlights: [
      'Multi-PDF drag-and-drop extraction via Gemini AI',
      'Mandatory inline editing & duplicate resolution',
      'Direct confirmed import into All Business Leads',
    ],
  },
  'import-history': {
    icon: FileSpreadsheet,
    stageLabel: 'PDF Audit Trail Ready',
    highlights: [
      'Track extracted, imported & duplicate batch counts',
      'Inspect linked business leads per uploaded PDF',
      'Retry failed files or remove logs safely',
    ],
  },
  'business-search': {
    icon: Search,
    stageLabel: 'Placeholder • Upcoming Prompt',
    highlights: [
      'Natural-language business discovery queries',
      'Automated website availability verification',
      'Direct import into All Business Leads',
    ],
  },
  'priority-leads': {
    icon: Star,
    stageLabel: 'Upcoming Workspace Module',
    highlights: [
      'Prioritised queue for businesses confirmed without a website',
      'Quick opportunity scoring & notes',
      'One-click move into active outreach',
    ],
  },
  outreach: {
    icon: MessageSquareText,
    stageLabel: 'Upcoming Workspace Module',
    highlights: [
      'Structured WhatsApp message templates',
      'Response status & follow-up reminders',
      'Conversation history per prospect',
    ],
  },
  analytics: {
    icon: BarChart3,
    stageLabel: 'Upcoming Workspace Module',
    highlights: [
      'Multi-city lead discovery trends',
      'Website gap ratio by industry sector',
      'Outreach conversion funnel metrics',
    ],
  },
  settings: {
    icon: Settings,
    stageLabel: 'Workspace Configuration Placeholder',
    highlights: [
      'Default target regions & industry preferences',
      'Team member roles & notification rules',
      'Future data & messaging integrations',
    ],
  },
};

export function EmptyState({
  sectionId,
  title,
  description,
  onReturnOverview,
}: EmptyStateProps) {
  const config = SECTION_CONFIG[sectionId];
  const Icon = config.icon;

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={description} />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="rounded-3xl border border-[#e3e3e3] bg-white px-6 py-14 sm:py-16 text-center shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)]"
      >
        <div className="relative mx-auto mb-6 w-28 h-28 flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-3xl bg-gradient-to-br from-[#0099ff]/15 via-sky-100/60 to-transparent rotate-6 border border-[#0099ff]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-2 rounded-2xl bg-white border border-[#e3e3e3] shadow-sm -rotate-3"
          />
          <div className="relative z-10 grid place-items-center h-14 w-14 rounded-2xl bg-[#0d0d0d] text-white shadow-md">
            <Icon className="h-6 w-6 text-[#0099ff]" aria-hidden="true" />
          </div>
          <span className="absolute -top-1 -right-1 z-10 grid place-items-center h-7 w-7 rounded-full bg-[#0099ff] text-white shadow">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f4f6f8] border border-[#e3e3e3] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#575757]">
          {config.stageLabel}
        </span>

        <h3 className="mt-4 font-display-leo text-[22px] sm:text-[26px] font-semibold text-[#0d0d0d]">
          {title}
        </h3>
        <p className="mt-2 max-w-[520px] mx-auto text-[14.5px] text-[#575757] leading-relaxed">
          {description} This view is a structured placeholder module ready for future integration.
        </p>

        <div className="mt-7 max-w-[520px] mx-auto grid grid-cols-1 gap-2 text-left">
          {config.highlights.map((item) => (
            <div
              key={item}
              className="flex items-center gap-2.5 rounded-xl border border-[#ececec] bg-[#f9fafb] px-4 py-2.5 text-[13px] text-[#0d0d0d]"
            >
              <span className="h-2 w-2 rounded-full bg-[#0099ff] shrink-0" aria-hidden="true" />
              <span>{item}</span>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <button
            type="button"
            onClick={onReturnOverview}
            className="inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[13.5px] font-semibold px-5 py-2.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Business Intelligence Overview</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
