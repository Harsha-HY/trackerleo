import { LucideIcon } from 'lucide-react';

interface AnalyticsEmptyStateProps {
  icon: LucideIcon;
  title?: string;
  message: string;
}

export function AnalyticsEmptyState({
  icon: Icon,
  title = 'No analytics data yet',
  message,
}: AnalyticsEmptyStateProps) {
  return (
    <div className="h-full w-full min-h-[210px] rounded-2xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-3 grid place-items-center h-10 w-10 rounded-xl bg-[#f1f5f9] text-[#64748b]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-[13.5px] font-semibold text-[#0d0d0d]">{title}</p>
      <p className="mt-1 text-[12px] text-[#64748b] max-w-[300px] leading-relaxed">
        {message}
      </p>
    </div>
  );
}
