import { ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  subtitle: string;
  badge?: string;
  children: ReactNode;
}

export function ChartCard({ title, subtitle, badge = 'Live data', children }: ChartCardProps) {
  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-[#575757]">{subtitle}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#f4f6f8] border border-[#e3e3e3] px-2.5 py-0.5 text-[10.5px] font-medium text-[#575757]">
          {badge}
        </span>
      </div>
      <div className="w-full h-[250px] sm:h-[270px] min-w-0">{children}</div>
    </section>
  );
}
