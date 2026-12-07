import { useMemo, useState } from 'react';
import { Building2, Search, X } from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { LeadWebsiteStatus } from '../../types/lead';
import { formatWebsiteVerificationLabel } from '../../utils/leadUtils';
import { StatusBadge } from './StatusBadge';

interface RecentLeadsTableProps {
  externalSearch: string;
  onGoToBusinessSearch?: () => void;
}

export function RecentLeadsTable({
  externalSearch,
  onGoToBusinessSearch,
}: RecentLeadsTableProps) {
  const { leads } = useLeadsWorkspace();
  const [tableSearch, setTableSearch] = useState('');
  const [websiteFilter, setWebsiteFilter] = useState<'All' | LeadWebsiteStatus>('All');

  const combinedQuery = (tableSearch || externalSearch).trim().toLowerCase();

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const matchesWebsite = websiteFilter === 'All' || lead.websiteStatus === websiteFilter;
      if (!matchesWebsite) return false;
      if (!combinedQuery) return true;
      return (
        lead.businessName.toLowerCase().includes(combinedQuery) ||
        lead.category.toLowerCase().includes(combinedQuery) ||
        lead.location.toLowerCase().includes(combinedQuery) ||
        lead.outreachStatus.toLowerCase().includes(combinedQuery)
      );
    });
  }, [leads, combinedQuery, websiteFilter]);

  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
              Recent Leads
            </h3>
            <span className="rounded-full bg-[#f4f6f8] border border-[#e3e3e3] px-2.5 py-0.5 text-[10.5px] font-medium text-[#575757]">
              {leads.length} Total
            </span>
          </div>
          <p className="mt-0.5 text-[12.5px] text-[#575757]">
            Discovered business records from your current workspace
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative min-w-[210px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8a8a8a]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Filter table by name, city..."
              aria-label="Search recent leads table"
              className="w-full rounded-full border border-[#e3e3e3] bg-[#f8fafc] pl-8 pr-7 py-1.5 text-[12.5px] text-[#0d0d0d] placeholder:text-[#8a8a8a] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            />
            {tableSearch && (
              <button
                type="button"
                onClick={() => setTableSearch('')}
                aria-label="Clear table search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a] hover:text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter table by website availability"
          >
            {(['All', 'No Website', 'Has Website', 'Unknown'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setWebsiteFilter(status)}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium transition-colors cursor-pointer ${
                  websiteFilter === status
                    ? 'bg-[#0d0d0d] text-white'
                    : 'bg-[#f4f6f8] text-[#575757] hover:bg-[#e9edf2] hover:text-[#0d0d0d]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {leads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] px-6 py-12 text-center">
          <div className="mx-auto mb-3 grid place-items-center h-11 w-11 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
            No business leads yet
          </p>
          <p className="mt-1 text-[13px] text-[#575757] max-w-[380px] mx-auto">
            Your discovered business prospects will appear here after you run your first search.
          </p>
          {onGoToBusinessSearch && (
            <button
              type="button"
              onClick={onGoToBusinessSearch}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[13px] font-semibold px-5 py-2 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Go to Business Search</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
          <table className="w-full min-w-[780px] text-left border-collapse">
            <thead>
              <tr className="border-y border-[#ececec] bg-[#fafbfc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                <th className="py-3 px-3">Business Name</th>
                <th className="py-3 px-3">Sector</th>
                <th className="py-3 px-3">Location</th>
                <th className="py-3 px-3">Website Status</th>
                <th className="py-3 px-3">Lead Priority</th>
                <th className="py-3 px-3">Outreach Status</th>
                <th className="py-3 px-3 text-right">Date Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f3f5] text-[13px]">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#575757]">
                    No leads match “{combinedQuery || websiteFilter}”. Try clearing your filter.
                  </td>
                </tr>
              ) : (
                filteredLeads.slice(0, 8).map((lead) => (
                  <tr key={lead.id} className="group hover:bg-[#f8fbff] transition-colors">
                    <td className="py-3.5 px-3 font-semibold text-[#0d0d0d] group-hover:text-[#0077ff] transition-colors">
                      {lead.businessName}
                    </td>
                    <td className="py-3.5 px-3 text-[#575757]">{lead.category}</td>
                    <td className="py-3.5 px-3 text-[#575757]">{lead.location}</td>
                    <td className="py-3.5 px-3">
                      <StatusBadge value={formatWebsiteVerificationLabel(lead.websiteStatus)} />
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusBadge value={lead.priority} />
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusBadge value={lead.outreachStatus} />
                    </td>
                    <td className="py-3.5 px-3 text-right text-[#64748b] tabular-nums">
                      {lead.dateAdded}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
