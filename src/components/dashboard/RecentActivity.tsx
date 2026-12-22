import { Activity, CalendarClock, MessageSquare, Search, Sparkles, Star, Trash2 } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { WorkspaceActivity } from '../../types/lead';
import { formatIstDateTime } from '../../utils/leadUtils';

const ACTIVITY_STYLE: Record<
  WorkspaceActivity['type'],
  { icon: typeof Search; bg: string; color: string }
> = {
  discovered: { icon: Search, bg: 'bg-[#0099ff]/10', color: 'text-[#0099ff]' },
  priority: { icon: Star, bg: 'bg-amber-500/10', color: 'text-amber-600' },
  outreach: { icon: MessageSquare, bg: 'bg-emerald-500/10', color: 'text-emerald-600' },
  followup: { icon: CalendarClock, bg: 'bg-violet-500/10', color: 'text-violet-600' },
  notes: { icon: Sparkles, bg: 'bg-sky-500/10', color: 'text-sky-600' },
  deleted: { icon: Trash2, bg: 'bg-rose-500/10', color: 'text-rose-600' },
};

export function RecentActivity() {
  const { activities } = useLeadsWorkspace();

  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-5">
        <div>
          <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
            Recent Activity
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[#575757]">Workspace action timeline</p>
        </div>
        <span className="rounded-full bg-[#f4f6f8] border border-[#e3e3e3] px-2.5 py-0.5 text-[10.5px] font-medium text-[#575757]">
          Live Log • IST
        </span>
      </div>

      {activities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] px-4 py-10 text-center">
          <div className="mx-auto mb-3 grid place-items-center h-10 w-10 rounded-xl bg-[#f1f5f9] text-[#64748b]">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-[13.5px] font-semibold text-[#0d0d0d]">No recent activity yet</p>
          <p className="mt-1 text-[12px] text-[#64748b] leading-relaxed">
            Actions such as discovering leads, updating priority or recording outreach will appear
            here.
          </p>
        </div>
      ) : (
        <ol className="space-y-4">
          {activities.slice(0, 8).map((item) => {
            const config = ACTIVITY_STYLE[item.type];
            const Icon = config.icon;
            const displayTime = item.createdAt ? formatIstDateTime(item.createdAt) : item.timestamp;
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 pb-3.5 border-b border-[#f3f4f6] last:border-b-0 last:pb-0"
              >
                <span
                  className={`mt-0.5 grid place-items-center h-8 w-8 shrink-0 rounded-xl ${config.bg} ${config.color}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <p className="text-[13px] font-semibold text-[#0d0d0d] truncate">
                      {item.title}
                    </p>
                    <span className="shrink-0 text-[10.5px] text-[#8a8a8a] tabular-nums">
                      {displayTime}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#575757] leading-relaxed">
                    {item.description}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-block rounded-md bg-[#f8fafc] border border-[#e5e7eb] px-2 py-0.5 text-[10.5px] font-medium text-[#64748b]">
                      {item.meta}
                    </span>
                    {item.actorName && (
                      <span className="inline-block rounded-md bg-[#0099ff]/10 px-2 py-0.5 text-[10.5px] font-medium text-[#0077ff]">
                        {item.actorName}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
