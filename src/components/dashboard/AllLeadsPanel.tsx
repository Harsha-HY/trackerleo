import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FilterX,
  Globe,
  HelpCircle,
  MapPin,
  Search,
  StickyNote,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../data/dashboardData';
import {
  BusinessLead,
  LeadFilterCriteria,
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadSortConfig,
  LeadWebsiteStatus,
  OUTREACH_STATUS_OPTIONS,
} from '../../types/lead';
import {
  exportLeadsToCsv,
  filterLeads,
  formatFieldOrFallback,
  formatWebsiteVerificationLabel,
  isValidHttpUrl,
  paginateLeads,
  sortLeads,
} from '../../utils/leadUtils';
import { LeadDetailDrawer } from './LeadDetailDrawer';
import { PageHeader } from './PageHeader';
import { StatusBadge } from './StatusBadge';

interface AllLeadsPanelProps {
  globalSearch: string;
  onGoToBusinessSearch: () => void;
  onAddEmployee?: () => void;
}

const DEFAULT_FILTERS: LeadFilterCriteria = {
  searchQuery: '',
  sector: 'All',
  location: 'All',
  sourcePdf: 'All',
  assignedEmployee: 'All',
  websiteStatus: 'All',
  priority: 'All',
  outreachStatus: 'All',
};

const PAGE_SIZE = 10;

export function AllLeadsPanel({
  globalSearch,
  onGoToBusinessSearch,
  onAddEmployee,
}: AllLeadsPanelProps) {
  const {
    leads,
    employees,
    isAdmin,
    updateLeadDetails,
    updateLeadAssignee,
    assignLeadsToEmployee,
    updateLeadPriority,
    updateLeadWebsiteVerification,
    updateLeadOutreachStatus,
    updateLeadNotes,
    deleteLead,
  } = useLeadsWorkspace();

  const [filters, setFilters] = useState<LeadFilterCriteria>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<LeadSortConfig>({
    field: 'dateAdded',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [pendingDeleteLead, setPendingDeleteLead] = useState<BusinessLead | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkedLeadIds, setCheckedLeadIds] = useState<Set<string>>(new Set());
  const [bulkAssigneeId, setBulkAssigneeId] = useState<string>('');
  const [assignBanner, setAssignBanner] = useState<string | null>(null);

  const meta = DASHBOARD_NAV_META['all-leads'];

  // Top statistics dynamically derived from actual records
  const stats = useMemo(() => {
    const total = leads.length;
    const verifiedWebsites = leads.filter((l) => l.websiteStatus === 'Has Website').length;
    const noWebsite = leads.filter((l) => l.websiteStatus === 'No Website').length;
    const unknown = leads.filter((l) => l.websiteStatus === 'Unknown').length;
    return [
      { label: 'Total Leads', value: total, icon: Building2, tone: 'text-[#0d0d0d]' },
      { label: 'Verified Websites', value: verifiedWebsites, icon: Globe, tone: 'text-emerald-600' },
      { label: 'No Website', value: noWebsite, icon: Globe, tone: 'text-amber-600' },
      { label: 'Website Status Unknown', value: unknown, icon: HelpCircle, tone: 'text-slate-600' },
    ];
  }, [leads]);

  const sectorOptions = useMemo(() => {
    const unique = Array.from(
      new Set(leads.flatMap((l) => [l.category, l.sector]).filter(Boolean) as string[])
    );
    return ['All', ...unique.sort()];
  }, [leads]);

  const locationOptions = useMemo(() => {
    const unique = Array.from(
      new Set(leads.map((l) => l.city || l.location).filter(Boolean) as string[])
    );
    return ['All', ...unique.sort()];
  }, [leads]);

  const sourcePdfOptions = useMemo(() => {
    const unique = Array.from(
      new Set(
        leads.map((l) => l.sourcePdfName || l.searchSource || 'Unknown').filter(Boolean) as string[]
      )
    );
    return ['All', ...unique.sort()];
  }, [leads]);

  const effectiveCriteria: LeadFilterCriteria = useMemo(
    () => ({
      ...filters,
      searchQuery: filters.searchQuery || globalSearch,
    }),
    [filters, globalSearch]
  );

  const filteredLeads = useMemo(
    () => filterLeads(leads, effectiveCriteria),
    [leads, effectiveCriteria]
  );

  const sortedLeads = useMemo(() => sortLeads(filteredLeads, sort), [filteredLeads, sort]);

  const { items: pagedLeads, totalPages, currentPage } = useMemo(
    () => paginateLeads(sortedLeads, page, PAGE_SIZE),
    [sortedLeads, page]
  );

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const hasActiveFilters =
    filters.searchQuery.trim() !== '' ||
    filters.sector !== 'All' ||
    (filters.location ?? 'All') !== 'All' ||
    (filters.sourcePdf ?? 'All') !== 'All' ||
    (filters.assignedEmployee ?? 'All') !== 'All' ||
    filters.websiteStatus !== 'All' ||
    filters.priority !== 'All' ||
    filters.outreachStatus !== 'All';

  const handleBulkAssign = async () => {
    const ids = Array.from(checkedLeadIds);
    if (ids.length === 0) return;
    const targetEmpId = bulkAssigneeId || null;
    const res = await assignLeadsToEmployee(ids, targetEmpId);
    if (res.ok) {
      const targetName = targetEmpId
        ? employees.find((e) => e.id === targetEmpId)?.name ?? 'Employee'
        : 'Unassigned';
      setAssignBanner(`Assigned ${ids.length} business lead(s) to ${targetName}.`);
      setCheckedLeadIds(new Set());
    }
  };

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const toggleSort = (field: LeadSortConfig['field']) => {
    setSort((prev) =>
      prev.field === field
        ? { field, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
        : { field, direction: 'asc' }
    );
  };

  const handleCopyPhone = async (e: React.MouseEvent, lead: BusinessLead) => {
    e.stopPropagation();
    if (!lead.phone) return;
    try {
      await navigator.clipboard.writeText(lead.phone);
      setCopiedId(lead.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteLead) return;
    if (selectedLeadId === pendingDeleteLead.id) {
      setSelectedLeadId(null);
    }
    deleteLead(pendingDeleteLead.id);
    setPendingDeleteLead(null);
  };

  const canExport = filteredLeads.length > 0;
  const exportDisabledReason =
    leads.length === 0
      ? 'Export is unavailable because there are no business leads yet.'
      : 'Export is unavailable because no leads match your current filters.';

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? meta.title : 'My Assigned Business Leads'}
        subtitle={
          isAdmin
            ? meta.description
            : 'Manage business clients assigned to you. Call, message, and update statuses cleanly.'
        }
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {isAdmin && onAddEmployee && (
              <button
                type="button"
                onClick={onAddEmployee}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f4f6f8] px-4 py-2.5 text-[13px] font-semibold text-[#0d0d0d] cursor-pointer"
              >
                <UserPlus className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
                <span>Add Employee</span>
              </button>
            )}
            <div className="flex flex-col items-start lg:items-end gap-1.5">
              <button
                type="button"
                disabled={!canExport}
                title={canExport ? 'Export filtered business leads to CSV' : exportDisabledReason}
                onClick={() => exportLeadsToCsv(sortedLeads)}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13.5px] font-semibold transition-colors ${
                  canExport
                    ? 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
                    : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
                }`}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              {!canExport && (
                <p className="text-[11.5px] text-[#64748b]">{exportDisabledReason}</p>
              )}
            </div>
          </div>
        }
      />

      {assignBanner && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          <span>{assignBanner}</span>
          <button
            type="button"
            onClick={() => setAssignBanner(null)}
            className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-[#e3e3e3] bg-white p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)]"
            >
              <div className="flex items-center justify-between text-[#575757]">
                <span className="text-[13px] font-medium">{item.label}</span>
                <Icon className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
              </div>
              <p
                className={`mt-3 font-display-leo text-[28px] font-bold tracking-tight tabular-nums leading-none ${item.tone}`}
              >
                {item.value.toLocaleString()}
              </p>
            </div>
          );
        })}
      </div>

      {/* Search & Filters Bar */}
      <section
        aria-label="Search and filter business leads"
        className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search by name, phone, location */}
          <div className="md:col-span-4 relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a8a8a]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, searchQuery: e.target.value }));
                setPage(1);
              }}
              placeholder="Search name, phone or location..."
              aria-label="Search by business name, phone number or location"
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] pl-10 pr-8 py-2 text-[13px] text-[#0d0d0d] placeholder:text-[#8a8a8a] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            />
            {filters.searchQuery && (
              <button
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a] hover:text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sector Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by business sector"
              value={filters.sector}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, sector: e.target.value }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              {sectorOptions.map((sec) => (
                <option key={sec} value={sec}>
                  {sec === 'All' ? 'All Sectors' : sec}
                </option>
              ))}
            </select>
          </div>

          {/* Website Status Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by website status"
              value={filters.websiteStatus}
              onChange={(e) => {
                setFilters((prev) => ({
                  ...prev,
                  websiteStatus: e.target.value as 'All' | LeadWebsiteStatus,
                }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              <option value="All">All Website Statuses</option>
              <option value="No Website">No Website</option>
              <option value="Has Website">Has Website</option>
              <option value="Unknown">Unknown (Not verified)</option>
            </select>
          </div>

          {/* Lead Priority Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by lead priority"
              value={filters.priority}
              onChange={(e) => {
                setFilters((prev) => ({
                  ...prev,
                  priority: e.target.value as 'All' | LeadPriorityLevel,
                }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Unverified">Unverified</option>
            </select>
          </div>

          {/* Outreach Status Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by outreach status"
              value={filters.outreachStatus}
              onChange={(e) => {
                setFilters((prev) => ({
                  ...prev,
                  outreachStatus: e.target.value as 'All' | LeadOutreachStatus,
                }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              <option value="All">All Outreach</option>
              {OUTREACH_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 ${
            isAdmin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          } gap-3`}
        >
          <select
            aria-label="Filter by location"
            value={filters.location ?? 'All'}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, location: e.target.value }));
              setPage(1);
            }}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            {locationOptions.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'All' ? 'All Locations' : loc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source PDF or discovery source"
            value={filters.sourcePdf ?? 'All'}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, sourcePdf: e.target.value }));
              setPage(1);
            }}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            {sourcePdfOptions.map((src) => (
              <option key={src} value={src}>
                {src === 'All' ? 'All Sources / PDFs' : src}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              aria-label="Filter by assigned employee"
              value={filters.assignedEmployee ?? 'All'}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, assignedEmployee: e.target.value }));
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              <option value="All">All Employees &amp; Unassigned</option>
              <option value="Unassigned">Unassigned Leads Only</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  Assigned: {emp.name} ({emp.stats.assignedLeadsCount})
                </option>
              ))}
            </select>
          )}
        </div>

        {isAdmin && checkedLeadIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0099ff]/30 bg-[#f0f9ff] px-4 py-2.5">
            <span className="text-[13px] font-semibold text-[#0d0d0d]">
              {checkedLeadIds.size} client(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select employee for bulk assignment"
                value={bulkAssigneeId}
                onChange={(e) => setBulkAssigneeId(e.target.value)}
                className="rounded-xl border border-[#e3e3e3] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#0d0d0d]"
              >
                <option value="">Unassign (Move to Admin Pool)</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    Assign to {emp.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleBulkAssign()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-1.5 text-[12.5px] font-semibold cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Apply Assignment</span>
              </button>
              <button
                type="button"
                onClick={() => setCheckedLeadIds(new Set())}
                className="text-[12px] font-medium text-[#575757] hover:text-[#0d0d0d] px-2 cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] text-[#575757]">
          <span>
            Showing <strong className="text-[#0d0d0d]">{filteredLeads.length}</strong> of{' '}
            <strong className="text-[#0d0d0d]">{leads.length}</strong> business leads
          </span>

          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={clearFilters}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
              hasActiveFilters
                ? 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer'
                : 'text-[#a3a3a3] cursor-not-allowed'
            }`}
          >
            <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </div>
      </section>

      {/* Main Content: Empty State OR 13-Column Horizontally Scrollable Table */}
      {leads.length === 0 ? (
        <section className="rounded-3xl border border-[#e3e3e3] bg-white px-6 py-16 text-center shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)]">
          <div className="mx-auto mb-5 grid place-items-center h-16 w-16 rounded-2xl bg-[#0099ff]/10 text-[#0099ff] border border-[#0099ff]/20">
            <Building2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="font-display-leo text-[22px] sm:text-[26px] font-semibold text-[#0d0d0d]">
            {isAdmin ? 'No business leads yet' : 'No clients assigned yet'}
          </h3>
          <p className="mt-2 max-w-[440px] mx-auto text-[14.5px] text-[#575757] leading-relaxed">
            {isAdmin
              ? 'Your discovered or PDF-imported business prospects will appear here.'
              : 'Your administrator will assign business clients directly to your workspace. Updates sync automatically.'}
          </p>
          {isAdmin && (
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
          )}
        </section>
      ) : filteredLeads.length === 0 ? (
        <section className="rounded-2xl border border-[#e3e3e3] bg-white px-6 py-12 text-center">
          <p className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
            No matching business leads
          </p>
          <p className="mt-1.5 text-[13.5px] text-[#575757]">
            Try adjusting or clearing your search and filter selections.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[13px] font-semibold px-4 py-2 transition-colors cursor-pointer"
          >
            <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </section>
      ) : (
        <section className="rounded-2xl border border-[#e3e3e3] bg-white shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1440px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e5e7eb] bg-[#fafbfc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                  {isAdmin && (
                    <th className="py-3.5 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all leads on current page"
                        checked={
                          pagedLeads.length > 0 &&
                          pagedLeads.every((l) => checkedLeadIds.has(l.id))
                        }
                        onChange={(e) => {
                          const next = new Set(checkedLeadIds);
                          if (e.target.checked) {
                            pagedLeads.forEach((l) => next.add(l.id));
                          } else {
                            pagedLeads.forEach((l) => next.delete(l.id));
                          }
                          setCheckedLeadIds(next);
                        }}
                        className="h-4 w-4 rounded border-[#d4d4d8] text-[#0099ff]"
                      />
                    </th>
                  )}
                  <th className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('businessName')}
                      className="inline-flex items-center gap-1 hover:text-[#0d0d0d] cursor-pointer"
                    >
                      <span>Business Name</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3.5 px-3">Contact Person</th>
                  <th className="py-3.5 px-3">Category / Sector</th>
                  <th className="py-3.5 px-3">Phone Number</th>
                  <th className="py-3.5 px-3">Email</th>
                  <th className="py-3.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('location')}
                      className="inline-flex items-center gap-1 hover:text-[#0d0d0d] cursor-pointer"
                    >
                      <span>Location</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3.5 px-3">Address</th>
                  <th className="py-3.5 px-3">Website</th>
                  <th className="py-3.5 px-3">Website Status</th>
                  <th className="py-3.5 px-3">Source / Origin</th>
                  <th className="py-3.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('priority')}
                      className="inline-flex items-center gap-1 hover:text-[#0d0d0d] cursor-pointer"
                    >
                      <span>Lead Priority</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3.5 px-3">Outreach Status</th>
                  <th className="py-3.5 px-3">Assigned Employee</th>
                  <th className="py-3.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('dateAdded')}
                      className="inline-flex items-center gap-1 hover:text-[#0d0d0d] cursor-pointer"
                    >
                      <span>Date Added</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f3f5] text-[13px]">
                {pagedLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setSelectedLeadId(lead.id)}
                    className="hover:bg-[#f8fbff] transition-colors cursor-pointer"
                  >
                    {isAdmin && (
                      <td
                        className="py-3.5 pl-4 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.businessName}`}
                          checked={checkedLeadIds.has(lead.id)}
                          onChange={(e) => {
                            const next = new Set(checkedLeadIds);
                            if (e.target.checked) next.add(lead.id);
                            else next.delete(lead.id);
                            setCheckedLeadIds(next);
                          }}
                          className="h-4 w-4 rounded border-[#d4d4d8] text-[#0099ff]"
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-4 font-semibold text-[#0d0d0d]">
                      {lead.businessName}
                    </td>
                    <td className="py-3.5 px-3 text-[#575757]">
                      {formatFieldOrFallback(lead.contactPerson)}
                    </td>
                    <td className="py-3.5 px-3 text-[#575757]">
                      <div>{formatFieldOrFallback(lead.category)}</div>
                      {lead.sector && lead.sector !== lead.category && (
                        <div className="text-[11px] text-[#737373]">{lead.sector}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-[#575757]">
                      <div className="flex items-center gap-1.5">
                        <span>{formatFieldOrFallback(lead.phone)}</span>
                        {lead.phone && (
                          <button
                            type="button"
                            onClick={(e) => handleCopyPhone(e, lead)}
                            title="Copy phone number"
                            aria-label={`Copy phone number for ${lead.businessName}`}
                            className="p-1 rounded-md text-[#64748b] hover:text-[#0099ff] hover:bg-[#f1f5f9] cursor-pointer"
                          >
                            {copiedId === lead.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-[#575757]">
                      {formatFieldOrFallback(lead.email)}
                    </td>
                    <td className="py-3.5 px-3 text-[#575757]">
                      {formatFieldOrFallback(lead.location)}
                    </td>
                    <td className="py-3.5 px-3 text-[#575757] max-w-[200px] truncate">
                      {formatFieldOrFallback(lead.address)}
                    </td>
                    <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                      {isValidHttpUrl(lead.website) ? (
                        <a
                          href={lead.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0099ff] hover:text-[#0077ff] hover:underline font-medium"
                        >
                          <span className="max-w-[140px] truncate">{lead.website}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-[#737373]">Not available</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusBadge value={formatWebsiteVerificationLabel(lead.websiteStatus)} />
                    </td>
                    <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                      {lead.sourcePdfName ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f6f8] px-2.5 py-0.5 text-[11px] font-medium text-[#0d0d0d]">
                          {lead.sourcePdfName}
                          {lead.sourcePage ? ` p.${lead.sourcePage}` : ''}
                        </span>
                      ) : isValidHttpUrl(lead.googleMapsUrl) ? (
                        <a
                          href={lead.googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0099ff] hover:text-[#0077ff] hover:underline font-medium"
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>Maps Link</span>
                        </a>
                      ) : (
                        <span className="text-[#737373]">
                          {lead.searchSource || 'Not available'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Change priority for ${lead.businessName}`}
                        value={lead.priority}
                        onChange={(e) =>
                          updateLeadPriority(lead.id, e.target.value as LeadPriorityLevel)
                        }
                        className="rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                      >
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Unverified">Unverified</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Change outreach status for ${lead.businessName}`}
                        value={lead.outreachStatus}
                        onChange={(e) =>
                          updateLeadOutreachStatus(
                            lead.id,
                            e.target.value as LeadOutreachStatus
                          )
                        }
                        className="rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                      >
                        {OUTREACH_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                      {isAdmin ? (
                        <select
                          aria-label={`Assign ${lead.businessName} to employee`}
                          value={lead.assignedEmployeeId ?? ''}
                          onChange={(e) =>
                            void updateLeadAssignee(lead.id, e.target.value || null)
                          }
                          className="rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                        >
                          <option value="">Unassigned</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#0099ff]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0077ff]">
                          {lead.assignedEmployee || 'Assigned'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-[#64748b] tabular-nums">
                      {lead.dateAdded}
                    </td>
                    <td
                      className="py-3.5 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.id)}
                          title="View details"
                          aria-label={`View details for ${lead.businessName}`}
                          className="p-1.5 rounded-lg text-[#575757] hover:text-[#0099ff] hover:bg-[#f1f5f9] cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.id)}
                          title="Add notes"
                          aria-label={`Add notes for ${lead.businessName}`}
                          className="p-1.5 rounded-lg text-[#575757] hover:text-[#0099ff] hover:bg-[#f1f5f9] cursor-pointer"
                        >
                          <StickyNote className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteLead(lead)}
                            title="Delete lead"
                            aria-label={`Delete ${lead.businessName}`}
                            className="p-1.5 rounded-lg text-[#575757] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#ececec] bg-[#fafbfc] text-[12.5px] text-[#575757]">
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#e3e3e3] bg-white px-3 py-1 font-medium text-[#0d0d0d] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-[#e3e3e3] bg-white px-3 py-1 font-medium text-[#0d0d0d] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Business Detail Drawer */}
      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLeadId(null)}
        onChangePriority={updateLeadPriority}
        onChangeWebsiteVerification={updateLeadWebsiteVerification}
        onChangeOutreachStatus={updateLeadOutreachStatus}
        onSaveNotes={updateLeadNotes}
        onUpdateDetails={updateLeadDetails}
        onChangeAssignee={(leadId, empId) => void updateLeadAssignee(leadId, empId)}
        onRequestDelete={(lead) => setPendingDeleteLead(lead)}
      />

      {/* Delete Confirmation Modal */}
      {pendingDeleteLead && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div
            onClick={() => setPendingDeleteLead(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-[400px] rounded-2xl border border-[#e3e3e3] bg-white p-6 shadow-2xl">
            <h3
              id="delete-confirm-title"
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
