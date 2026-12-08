import { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { getStoredDashboardToken } from '../../services/workspaceApi';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  badgeText?: string;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  badgeText,
  actions,
}: PageHeaderProps) {
  const resolvedBadge =
    badgeText ??
    (getStoredDashboardToken()
      ? 'Synced Workspace • Live State'
      : 'Local Workspace • Live State');

  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#e3e3e3]">
      <div className="space-y-2 max-w-[680px]">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0099ff]/25 bg-[#0099ff]/[0.07] px-3 py-1 text-[11px] font-semibold text-[#0077ff]">
          <Sparkles className="h-3 w-3 text-[#0099ff]" aria-hidden="true" />
          <span>{resolvedBadge}</span>
        </div>
        <h2 className="font-display-leo text-[24px] sm:text-[30px] font-semibold tracking-[-0.02em] text-[#0d0d0d] leading-tight">
          {title}
        </h2>
        <p className="text-[14.5px] sm:text-[15px] text-[#575757] leading-relaxed">{subtitle}</p>
      </div>

      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
