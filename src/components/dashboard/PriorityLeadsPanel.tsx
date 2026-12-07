import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  FilterX,
  Flame,
  Globe,
  HelpCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../data/dashboardData';
import {
  BusinessLead,
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
  OUTREACH_STATUS_OPTIONS,
} from '../../types/lead';
import { groupLeadsByPriority, sortLeads } from '../../utils/leadUtils';
import { LeadDetailDrawer } from './LeadDetailDrawer';
import { PageHeader } from './PageHeader';
import { PriorityOpportunityCard } from './PriorityOpportunityCard';

interface PriorityLeadsPanelProps {
  globalSearch: string;
  onGoToBusinessSearch: () => void;
}

export function PriorityLeadsPanel({
  globalSearch,
  onGoToBusinessSearch,
}: PriorityLeadsPanelProps) {
  const {
    leads,
    updateLeadPriority,
    updateLeadWebsiteVerification,
    updateLeadOutreachStatus,
    updateLeadNotes,
    deleteLead,
  } = useLeadsWorkspace();

  const [nameSearch, setNameSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | LeadPriorityLevel>('All');
  const [outreachFilter, setOutreachFilter] = useState<'All' | LeadOutreachStatus>('All');
  const [verificationFilter, setVerificationFilter] = useState<'All' | LeadWebsiteStatus>('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [pendingDeleteLead, setPendingDeleteLead] = useState<BusinessLead | null>(null);

  const meta = DASHBOARD_NAV_META['priority-leads'];

  // Dynamic summary counts directly from shared leads store
  const summaryCounts = useMemo(() => {
    const grouped = groupLeadsByPriority(leads);
    return {
      High: grouped.High.length,
      Medium: grouped.Medium.length,
      Unverified: grouped.Unverified.length,
    };
  }, [leads]);

  const categoryOptions = useMemo(() => {
    const set = Array.from(new Set(leads.map((l) => l.category).filter(Boolean)));
    return ['All', ...set.sort()];
  }, [leads]);

  const locationOptions = useMemo(() => {
    const set = Array.from(new Set(leads.map((l) => l.location).filter(Boolean)));
    return ['All', ...set.sort()];
  }, [leads]);

  const filteredAndSortedLeads = useMemo(() => {
    const query = (nameSearch || globalSearch).trim().toLowerCase();

    const matched = leads.filter((lead) => {
      if (query && !lead.businessName.toLowerCase().includes(query)) return false;
      if (categoryFilter !== 'All' && lead.category !== categoryFilter) return false;
      if (locationFilter !== 'All' && lead.location !== locationFilter) return false;
      if (priorityFilter !== 'All' && lead.priority !== priorityFilter) return false;
      if (outreachFilter !== 'All' && lead.outreachStatus !== outreachFilter) return false;
      if (verificationFilter !== 'All' && lead.websiteStatus !== verificationFilter) {
        return false;
      }
      return true;
    });

    return sortLeads(matched, {
      field: 'dateAdded',
      direction: sortOrder === 'newest' ? 'desc' : 'asc',
    });
  }, [
    leads,
    nameSearch,
    globalSearch,
    categoryFilter,
    locationFilter,
    priorityFilter,
    outreachFilter,
    verificationFilter,
    sortOrder,
  ]);

  const groupedFiltered = useMemo(
    () => groupLeadsByPriority(filteredAndSortedLeads),
    [filteredAndSortedLeads]
  );

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const hasActiveFilters =
    nameSearch.trim() !== '' ||
    categoryFilter !== 'All' ||
    locationFilter !== 'All' ||
    priorityFilter !== 'All' ||
    outreachFilter !== 'All' ||
    verificationFilter !== 'All';

  const clearFilters = () => {
    setNameSearch('');
    setCategoryFilter('All');
    setLocationFilter('All');
    setPriorityFilter('All');
    setOutreachFilter('All');
    setVerificationFilter('All');
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteLead) return;
    if (selectedLeadId === pendingDeleteLead.id) {
      setSelectedLeadId(null);
    }
    deleteLead(pendingDeleteLead.id);
    setPendingDeleteLead(null);
  };

  const summaryCards: {
    key: LeadPriorityLevel;
    title: string;
    subtitle: string;
    count: number;
    icon: typeof Flame;
    badgeClass: string;
    activeRing: string;
  }[] = [
    {
      key: 'High',
      title: 'High Priority',
      subtitle: 'Confirmed businesses without a website',
      count: summaryCounts.High,
      icon: Flame,
      badgeClass: 'bg-rose-50 text-rose-600 border-rose-200',
      activeRing: 'border-rose-400 ring-2 ring-rose-500/15',
    },
    {
      key: 'Medium',
      title: 'Medium Priority',
      subtitle: 'Businesses with an existing website identified',
      count: summaryCounts.Medium,
      icon: Globe,
      badgeClass: 'bg-sky-50 text-[#0077ff] border-sky-200',
      activeRing: 'border-[#0099ff] ring-2 ring-[#0099ff]/15',
    },
    {
      key: 'Unverified',
      title: 'Unverified',
      subtitle: 'Website availability still needs checking',
      count: summaryCounts.Unverified,
      icon: HelpCircle,
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      activeRing: 'border-slate-400 ring-2 ring-slate-400/20',
    },
  ];

  const categorySections: {
    key: LeadPriorityLevel;
    heading: string;
    subheading: string;
    emptyText: string;
  }[] = [
    {
      key: 'High',
      heading: 'High Priority — No Website',
      subheading: 'Businesses whose lack of a website has been confirmed.',
      emptyText: 'No High Priority opportunities match your current selection.',
    },
    {
      key: 'Medium',
      heading: 'Medium Priority — Website Exists',
      subheading:
        'Businesses with an identified website available for manual review or improvement evaluation.',
      emptyText: 'No Medium Priority opportunities match your current selection.',
    },
    {
      key: 'Unverified',
      heading: 'Unverified — Needs Checking',
      subheading: 'Businesses where website availability cannot yet be confirmed.',
      emptyText: 'No Unverified businesses match your current selection.',
    },
  ];

  const visibleSections =
    priorityFilter === 'All'
      ? categorySections
      : categorySections.filter((s) => s.key === priorityFilter);

  return (
    <div className="space-y-6">
      <PageHeader title={meta.title} subtitle={meta.description} />

      {/* 3 Priority Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const isSelected = priorityFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() =>
                setPriorityFilter((prev) => (prev === card.key ? 'All' : card.key))
              }
              aria-pressed={isSelected}
              className={`text-left rounded-2xl border bg-white p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] transition-all duration-200 cursor-pointer ${
                isSelected
                  ? card.activeRing
                  : 'border-[#e3e3e3] hover:border-[#0099ff]/40'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-[#0d0d0d]">{card.title}</p>
                  <p className="mt-0.5 text-[12px] text-[#575757]">{card.subtitle}</p>
                </div>
                <span
                  className={`grid place-items-center h-9 w-9 shrink-0 rounded-xl border ${card.badgeClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <p className="font-display-leo text-[30px] font-bold tracking-tight text-[#0d0d0d] tabular-nums leading-none">
                  {card.count.toLocaleString()}
                </p>
                <span className="text-[11px] font-medium text-[#0099ff]">
                  {isSelected ? 'Filtered • Click to show all' : 'Click to filter'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters and Search Bar */}
      <section
        aria-label="Search and filter priority opportunities"
        className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search by Business Name */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a8a8a]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={nameSearch}
              onChange={(e) => setNameSearch(e.target.value)}
              placeholder="Search business name..."
              aria-label="Search by business name"
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] pl-10 pr-8 py-2 text-[13px] text-[#0d0d0d] placeholder:text-[#8a8a8a] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            />
            {nameSearch && (
              <button
                type="button"
                onClick={() => setNameSearch('')}
                aria-label="Clear business name search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a] hover:text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filter by Category */}
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          {/* Filter by Location */}
          <select
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            {locationOptions.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'All' ? 'All Locations' : loc}
              </option>
            ))}
          </select>

          {/* Filter by Priority */}
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'All' | LeadPriorityLevel)
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Unverified">Unverified</option>
          </select>

          {/* Filter by Outreach Status */}
          <select
            aria-label="Filter by outreach status"
            value={outreachFilter}
            onChange={(e) =>
              setOutreachFilter(e.target.value as 'All' | LeadOutreachStatus)
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Outreach Statuses</option>
            {OUTREACH_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          {/* Filter by Verification Status */}
          <select
            aria-label="Filter by website verification status"
            value={verificationFilter}
            onChange={(e) =>
              setVerificationFilter(e.target.value as 'All' | LeadWebsiteStatus)
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Verification Statuses</option>
            <option value="No Website">No Website</option>
            <option value="Has Website">Has Website</option>
            <option value="Unknown">Not verified</option>
          </select>

          {/* Sort Order */}
          <select
            aria-label="Sort priority leads"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="newest">Sort by Newest</option>
            <option value="oldest">Sort by Oldest</option>
          </select>

          {/* Clear Filters */}
          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={clearFilters}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-medium transition-colors ${
              hasActiveFilters
                ? 'border-[#e3e3e3] bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer'
                : 'border-[#ececec] bg-[#fafafa] text-[#a3a3a3] cursor-not-allowed'
            }`}
          >
            <FilterX className="h-4 w-4" aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </div>
      </section>

      {/* Main Empty State OR Grouped Priority Sections */}
      {leads.length === 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border border-[#e3e3e3] bg-white px-6 py-16 text-center shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)]"
        >
          <div className="mx-auto mb-5 grid place-items-center h-16 w-16 rounded-2xl bg-[#0099ff]/10 text-[#0099ff] border border-[#0099ff]/20">
            <Sparkles className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="font-display-leo text-[22px] sm:text-[26px] font-semibold text-[#0d0d0d]">
            No priority opportunities yet
          </h3>
          <p className="mt-2 max-w-[460px] mx-auto text-[14.5px] text-[#575757] leading-relaxed">
            Businesses will appear here once they are discovered and their website status is
            verified.
          </p>
          <div className="mt-7">
            <button
              type="button"
              onClick={onGoToBusinessSearch}
              className="inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[14px] font-semibold px-6 py-3 transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Go to Business Search</span>
            </button>
          </div>
        </motion.section>
      ) : (
        <div className="space-y-8">
          {visibleSections.map((section) => {
            const sectionLeads = groupedFiltered[section.key];
            return (
              <section key={section.key} className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display-leo text-[18px] sm:text-[20px] font-semibold text-[#0d0d0d]">
                      {section.heading}
                    </h3>
                    <p className="text-[13px] text-[#575757]">{section.subheading}</p>
                  </div>
                  <span className="rounded-full bg-white border border-[#e3e3e3] px-3 py-1 text-[12px] font-semibold text-[#0d0d0d] tabular-nums">
                    {sectionLeads.length} {sectionLeads.length === 1 ? 'business' : 'businesses'}
                  </span>
                </div>

                {sectionLeads.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#d4d4d8] bg-white px-5 py-8 text-center">
                    <AlertCircle
                      className="mx-auto mb-2 h-5 w-5 text-[#94a3b8]"
                      aria-hidden="true"
                    />
                    <p className="text-[13.5px] font-medium text-[#0d0d0d]">
                      {section.emptyText}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {sectionLeads.map((lead) => (
                      <PriorityOpportunityCard
                        key={lead.id}
                        lead={lead}
                        onViewDetails={(item) => setSelectedLeadId(item.id)}
                        onChangePriority={updateLeadPriority}
                        onChangeOutreachStatus={updateLeadOutreachStatus}
                        onChangeWebsiteVerification={updateLeadWebsiteVerification}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Shared Business Detail Drawer */}
      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLeadId(null)}
        onChangePriority={updateLeadPriority}
        onChangeWebsiteVerification={updateLeadWebsiteVerification}
        onChangeOutreachStatus={updateLeadOutreachStatus}
        onSaveNotes={updateLeadNotes}
        onRequestDelete={(lead) => setPendingDeleteLead(lead)}
      />

      {/* Delete Confirmation Modal */}
      {pendingDeleteLead && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="priority-delete-confirm-title"
        >
          <div
            onClick={() => setPendingDeleteLead(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-[400px] rounded-2xl border border-[#e3e3e3] bg-white p-6 shadow-2xl">
            <h3
              id="priority-delete-confirm-title"
              className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]"
            >
              Confirm Lead Deletion
            </h3>
            <p className="mt-2 text-[13.5px] text-[#575757] leading-relaxed">
              Are you sure you want to remove{' '}
              <strong className="text-[#0d0d0d]">{pendingDeleteLead.businessName}</strong> from
              your workspace? This action cannot be undone.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDeleteLead(null)}
                className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f1f5f9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                Delete Lead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
