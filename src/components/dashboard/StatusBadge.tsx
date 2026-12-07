import {
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
} from '../../types/lead';

type BadgeVariant =
  | LeadWebsiteStatus
  | LeadPriorityLevel
  | LeadOutreachStatus
  | 'Not verified'
  | string;

const VARIANT_STYLES: Record<string, string> = {
  'No Website': 'bg-amber-50 text-amber-800 border-amber-200/90',
  'Has Website': 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
  Unknown: 'bg-slate-100 text-slate-700 border-slate-200',
  'Not verified': 'bg-slate-100 text-slate-700 border-slate-200',
  High: 'bg-rose-50 text-rose-700 border-rose-200/90',
  Medium: 'bg-sky-50 text-sky-700 border-sky-200/90',
  Unverified: 'bg-slate-100 text-slate-600 border-slate-200',
  Interested: 'bg-[#0099ff]/12 text-[#0077ff] border-[#0099ff]/30',
  Contacted: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
  'Not Interested': 'bg-rose-50 text-rose-700 border-rose-200/90',
  'No Response': 'bg-amber-50 text-amber-800 border-amber-200/90',
  'Follow-up Required': 'bg-violet-50 text-violet-700 border-violet-200/90',
  Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200/90',
  'Not Contacted': 'bg-slate-100 text-slate-600 border-slate-200',
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200/90',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200/90',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200/90',
  'Due Today': 'bg-amber-50 text-amber-800 border-amber-200/90',
  Upcoming: 'bg-sky-50 text-sky-700 border-sky-200/90',
};

const DOT_COLORS: Record<string, string> = {
  'No Website': 'bg-amber-500',
  'Has Website': 'bg-emerald-500',
  Unknown: 'bg-slate-400',
  'Not verified': 'bg-slate-400',
  High: 'bg-rose-500',
  Medium: 'bg-sky-500',
  Unverified: 'bg-slate-400',
  Interested: 'bg-[#0099ff]',
  Contacted: 'bg-indigo-500',
  'Not Interested': 'bg-rose-500',
  'No Response': 'bg-amber-500',
  'Follow-up Required': 'bg-violet-500',
  Converted: 'bg-emerald-500',
  'Not Contacted': 'bg-slate-400',
  Scheduled: 'bg-sky-500',
  Completed: 'bg-emerald-500',
  Cancelled: 'bg-slate-400',
  Overdue: 'bg-rose-500',
  'Due Today': 'bg-amber-500',
  Upcoming: 'bg-sky-500',
};

export function StatusBadge({ value }: { value: BadgeVariant }) {
  const style = VARIANT_STYLES[value] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  const dot = DOT_COLORS[value] ?? 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap ${style}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      <span>{value}</span>
    </span>
  );
}
