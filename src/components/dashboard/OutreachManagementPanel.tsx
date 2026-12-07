import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Building2,
  CalendarClock,
  Eye,
  FilterX,
  MessageSquare,
  PhoneCall,
  PlusCircle,
  Search,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../data/dashboardData';
import {
  BusinessLead,
  CONTACT_METHOD_OPTIONS,
  LeadOutreachStatus,
  LeadPriorityLevel,
  OUTREACH_STATUS_OPTIONS,
  OutreachContactMethod,
} from '../../types/lead';
import {
  classifyFollowUpBucket,
  formatFieldOrFallback,
  getTodayIsoDate,
  getValidWhatsAppDigits,
} from '../../utils/leadUtils';
import { AddOutreachActivityModal } from './AddOutreachActivityModal';
import { FollowUpsSection } from './FollowUpsSection';
import { OutreachDetailDrawer } from './OutreachDetailDrawer';
import { PageHeader } from './PageHeader';
import { StatusBadge } from './StatusBadge';
import { WhatsAppComposerModal } from './WhatsAppComposerModal';

interface OutreachManagementPanelProps {
  globalSearch: string;
  onGoToBusinessSearch: () => void;
}

export function OutreachManagementPanel({
  globalSearch,
  onGoToBusinessSearch,
}: OutreachManagementPanelProps) {
  const {
    leads,
    outreachActivities,
    followUps,
    updateLeadPriority,
    updateLeadOutreachStatus,
    updateLeadNotes,
    addOutreachActivity,
    scheduleFollowUp,
    rescheduleFollowUp,
    completeFollowUp,
    cancelFollowUp,
  } = useLeadsWorkspace();

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | LeadPriorityLevel>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | LeadOutreachStatus>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | OutreachContactMethod>('All');
  const [followUpBucketFilter, setFollowUpBucketFilter] = useState<
    'All' | 'Due Today' | 'Upcoming' | 'Overdue' | 'No Follow-up'
  >('All');
  const [followUpExactDate, setFollowUpExactDate] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'latest-contact' | 'next-followup'>('latest-contact');

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [addActivityLeadId, setAddActivityLeadId] = useState<string | null>(null);
  const [addActivityOpen, setAddActivityOpen] = useState(false);
  const [whatsAppLead, setWhatsAppLead] = useState<BusinessLead | null>(null);

  const meta = DASHBOARD_NAV_META.outreach;
  const todayIso = getTodayIsoDate();

  // Dynamic outreach summary cards
  const summaryMetrics = useMemo(() => {
    const totalLeads = leads.length;
    const notContacted = leads.filter((l) => l.outreachStatus === 'Not Contacted').length;
    const contacted = leads.filter((l) => l.outreachStatus === 'Contacted').length;
    const interested = leads.filter((l) => l.outreachStatus === 'Interested').length;
    const followUpsDue = followUps.filter((f) => {
      const b = classifyFollowUpBucket(f, todayIso);
      return b === 'Due Today' || b === 'Overdue';
    }).length;
    const converted = leads.filter((l) => l.outreachStatus === 'Converted').length;

    return [
      { label: 'Total Leads', value: totalLeads, icon: Building2, tone: 'text-[#0d0d0d]' },
      { label: 'Not Contacted', value: notContacted, icon: PhoneCall, tone: 'text-slate-600' },
      { label: 'Contacted', value: contacted, icon: MessageSquare, tone: 'text-indigo-600' },
      { label: 'Interested', value: interested, icon: Sparkles, tone: 'text-[#0099ff]' },
      { label: 'Follow-ups Due', value: followUpsDue, icon: CalendarClock, tone: 'text-amber-600' },
      { label: 'Converted', value: converted, icon: Award, tone: 'text-emerald-600' },
    ];
  }, [leads, followUps, todayIso]);

  const employeeOptions = useMemo(() => {
    const unique = Array.from(
      new Set(leads.map((l) => l.assignedEmployee?.trim()).filter((v): v is string => Boolean(v)))
    );
    return ['All', 'Unassigned', ...unique.sort()];
  }, [leads]);

  // Map leadId -> set of contact methods logged
  const methodsByLead = useMemo(() => {
    const map = new Map<string, Set<OutreachContactMethod>>();
    outreachActivities.forEach((act) => {
      const set = map.get(act.leadId) ?? new Set<OutreachContactMethod>();
      set.add(act.contactMethod);
      map.set(act.leadId, set);
    });
    return map;
  }, [outreachActivities]);

  const filteredAndSortedLeads = useMemo(() => {
    const query = (searchQuery || globalSearch).trim().toLowerCase();

    const matched = leads.filter((lead) => {
      if (query) {
        const nameMatch = lead.businessName.toLowerCase().includes(query);
        const phoneMatch = (lead.phone ?? '').toLowerCase().includes(query);
        if (!nameMatch && !phoneMatch) return false;
      }
      if (priorityFilter !== 'All' && lead.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && lead.outreachStatus !== statusFilter) return false;
      if (methodFilter !== 'All') {
        const set = methodsByLead.get(lead.id);
        if (!set || !set.has(methodFilter)) return false;
      }
      if (followUpBucketFilter !== 'All') {
        const nextDate = lead.nextFollowUpDate ?? null;
        if (followUpBucketFilter === 'No Follow-up' && nextDate) return false;
        if (followUpBucketFilter === 'Due Today' && nextDate !== todayIso) return false;
        if (followUpBucketFilter === 'Overdue' && (!nextDate || nextDate >= todayIso)) {
          return false;
        }
        if (followUpBucketFilter === 'Upcoming' && (!nextDate || nextDate <= todayIso)) {
          return false;
        }
      }
      if (followUpExactDate && lead.nextFollowUpDate !== followUpExactDate) return false;
      if (employeeFilter !== 'All') {
        if (employeeFilter === 'Unassigned' && lead.assignedEmployee?.trim()) return false;
        if (employeeFilter !== 'Unassigned' && lead.assignedEmployee?.trim() !== employeeFilter) {
          return false;
        }
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'latest-contact') {
        const aDate = a.lastContactedDate ?? '';
        const bDate = b.lastContactedDate ?? '';
        return bDate.localeCompare(aDate);
      }
      const aNext = a.nextFollowUpDate ?? '9999-99-99';
      const bNext = b.nextFollowUpDate ?? '9999-99-99';
      return aNext.localeCompare(bNext);
    });
  }, [
    leads,
    searchQuery,
    globalSearch,
    priorityFilter,
    statusFilter,
    methodFilter,
    methodsByLead,
    followUpBucketFilter,
    followUpExactDate,
    employeeFilter,
    sortBy,
    todayIso,
  ]);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    priorityFilter !== 'All' ||
    statusFilter !== 'All' ||
    methodFilter !== 'All' ||
    followUpBucketFilter !== 'All' ||
    followUpExactDate !== '' ||
    employeeFilter !== 'All';

  const clearFilters = () => {
    setSearchQuery('');
    setPriorityFilter('All');
    setStatusFilter('All');
    setMethodFilter('All');
    setFollowUpBucketFilter('All');
    setFollowUpExactDate('');
    setEmployeeFilter('All');
  };

  const openAddActivityFor = (leadId: string | null) => {
    setAddActivityLeadId(leadId);
    setAddActivityOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={meta.title}
        subtitle={meta.description}
        actions={
          <button
            type="button"
            disabled={leads.length === 0}
            title={
              leads.length === 0
                ? 'Discover or add a business lead before recording outreach'
                : 'Record new outreach activity'
            }
            onClick={() => openAddActivityFor(leads[0]?.id ?? null)}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13.5px] font-semibold transition-colors ${
              leads.length > 0
                ? 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
                : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
            }`}
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Add Outreach Activity</span>
          </button>
        }
      />

      {/* 6 Outreach Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {summaryMetrics.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)]"
            >
              <div className="flex items-center justify-between gap-2 text-[#575757]">
                <span className="text-[12px] font-medium leading-tight">{card.label}</span>
                <Icon className="h-4 w-4 text-[#0099ff] shrink-0" aria-hidden="true" />
              </div>
              <p
                className={`mt-3 font-display-leo text-[26px] font-bold tracking-tight tabular-nums leading-none ${card.tone}`}
              >
                {card.value.toLocaleString()}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filters and Search */}
      <section
        aria-label="Search and filter outreach records"
        className="rounded-2xl border border-[#e3e3e3] bg-white p-4 sm:p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Business Name or Phone */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a8a8a]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search business or phone..."
              aria-label="Search business name or phone number"
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] pl-10 pr-8 py-2 text-[13px] text-[#0d0d0d] placeholder:text-[#8a8a8a] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8a8a8a] hover:text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | LeadPriorityLevel)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Unverified">Unverified</option>
          </select>

          <select
            aria-label="Filter by outreach status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | LeadOutreachStatus)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Outreach Statuses</option>
            {OUTREACH_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by contact method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as 'All' | OutreachContactMethod)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Contact Methods</option>
            {CONTACT_METHOD_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by follow-up schedule"
            value={followUpBucketFilter}
            onChange={(e) =>
              setFollowUpBucketFilter(
                e.target.value as 'All' | 'Due Today' | 'Upcoming' | 'Overdue' | 'No Follow-up'
              )
            }
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            <option value="All">All Follow-up Dates</option>
            <option value="Due Today">Due Today</option>
            <option value="Upcoming">Upcoming</option>
            <option value="Overdue">Overdue</option>
            <option value="No Follow-up">No Follow-up Scheduled</option>
          </select>

          <input
            type="date"
            aria-label="Filter by exact follow-up date"
            value={followUpExactDate}
            onChange={(e) => setFollowUpExactDate(e.target.value)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />

          <select
            aria-label="Filter by assigned employee"
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          >
            {employeeOptions.map((emp) => (
              <option key={emp} value={emp}>
                {emp === 'All' ? 'All Assigned Employees' : emp}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Sort outreach table"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'latest-contact' | 'next-followup')
              }
              className="flex-1 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              <option value="latest-contact">Sort: Latest Contact</option>
              <option value="next-followup">Sort: Next Follow-up</option>
            </select>

            <button
              type="button"
              disabled={!hasActiveFilters}
              onClick={clearFilters}
              title="Clear filters"
              aria-label="Clear filters"
              className={`grid place-items-center px-3 rounded-xl border transition-colors ${
                hasActiveFilters
                  ? 'border-[#e3e3e3] bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer'
                  : 'border-[#ececec] bg-[#fafafa] text-[#a3a3a3] cursor-not-allowed'
              }`}
            >
              <FilterX className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Outreach Table OR Empty State */}
      {leads.length === 0 ? (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="rounded-3xl border border-[#e3e3e3] bg-white px-6 py-14 text-center shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)]"
        >
          <div className="mx-auto mb-5 grid place-items-center h-16 w-16 rounded-2xl bg-[#0099ff]/10 text-[#0099ff] border border-[#0099ff]/20">
            <MessageSquare className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="font-display-leo text-[22px] sm:text-[26px] font-semibold text-[#0d0d0d]">
            No outreach activities yet
          </h3>
          <p className="mt-2 max-w-[480px] mx-auto text-[14.5px] text-[#575757] leading-relaxed">
            Start recording calls, WhatsApp conversations and follow-ups to manage your business
            relationships.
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
        <section className="rounded-2xl border border-[#e3e3e3] bg-white shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ececec] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display-leo text-[16px] font-semibold text-[#0d0d0d]">
                Outreach Pipeline Table
              </h3>
              <p className="text-[12px] text-[#575757]">
                Click any business row to view full conversation history and timeline
              </p>
            </div>
            <span className="text-[12px] text-[#575757]">
              Showing <strong className="text-[#0d0d0d]">{filteredAndSortedLeads.length}</strong> of{' '}
              <strong className="text-[#0d0d0d]">{leads.length}</strong>
            </span>
          </div>

          {filteredAndSortedLeads.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[15px] font-semibold text-[#0d0d0d]">
                No businesses match your outreach filters
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] text-white px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1160px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e5e7eb] bg-[#fafbfc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                    <th className="py-3.5 px-4">Business Name</th>
                    <th className="py-3.5 px-3">Business Category</th>
                    <th className="py-3.5 px-3">Contact Number</th>
                    <th className="py-3.5 px-3">Location</th>
                    <th className="py-3.5 px-3">Priority</th>
                    <th className="py-3.5 px-3">Outreach Status</th>
                    <th className="py-3.5 px-3">Last Contacted</th>
                    <th className="py-3.5 px-3">Next Follow-up</th>
                    <th className="py-3.5 px-3">Assigned Employee</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f3f5] text-[13px]">
                  {filteredAndSortedLeads.map((lead) => {
                    const validWhatsApp = Boolean(getValidWhatsAppDigits(lead.phone));
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => setSelectedLeadId(lead.id)}
                        className="hover:bg-[#f8fbff] transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-semibold text-[#0d0d0d]">
                          {lead.businessName}
                        </td>
                        <td className="py-3.5 px-3 text-[#575757]">
                          {formatFieldOrFallback(lead.category)}
                        </td>
                        <td className="py-3.5 px-3 text-[#575757]">
                          {formatFieldOrFallback(lead.phone)}
                        </td>
                        <td className="py-3.5 px-3 text-[#575757]">
                          {formatFieldOrFallback(lead.location)}
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusBadge value={lead.priority} />
                        </td>
                        <td className="py-3.5 px-3" onClick={(e) => e.stopPropagation()}>
                          <select
                            aria-label={`Outreach status for ${lead.businessName}`}
                            value={lead.outreachStatus}
                            onChange={(e) =>
                              updateLeadOutreachStatus(
                                lead.id,
                                e.target.value as LeadOutreachStatus
                              )
                            }
                            className="rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                          >
                            {OUTREACH_STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-3 text-[#64748b] tabular-nums">
                          {formatFieldOrFallback(lead.lastContactedDate)}
                        </td>
                        <td className="py-3.5 px-3 text-[#64748b] tabular-nums">
                          {formatFieldOrFallback(lead.nextFollowUpDate)}
                        </td>
                        <td className="py-3.5 px-3 text-[#575757]">
                          <span className="inline-flex items-center gap-1">
                            {lead.assignedEmployee ? (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-[#0099ff]" />
                                <span>{lead.assignedEmployee}</span>
                              </>
                            ) : (
                              'Not available'
                            )}
                          </span>
                        </td>
                        <td
                          className="py-3.5 px-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedLeadId(lead.id)}
                              title="View outreach details"
                              aria-label={`View outreach details for ${lead.businessName}`}
                              className="p-1.5 rounded-lg text-[#575757] hover:text-[#0099ff] hover:bg-[#f1f5f9] cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openAddActivityFor(lead.id)}
                              title="Add outreach activity"
                              aria-label={`Add outreach activity for ${lead.businessName}`}
                              className="p-1.5 rounded-lg text-[#575757] hover:text-[#0099ff] hover:bg-[#f1f5f9] cursor-pointer"
                            >
                              <PlusCircle className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={!validWhatsApp}
                              title={
                                validWhatsApp
                                  ? 'Prepare WhatsApp message'
                                  : 'WhatsApp unavailable: no valid phone number on record'
                              }
                              aria-label={`WhatsApp ${lead.businessName}`}
                              onClick={() => setWhatsAppLead(lead)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                validWhatsApp
                                  ? 'text-emerald-600 hover:bg-emerald-50 cursor-pointer'
                                  : 'text-[#cbd5e1] cursor-not-allowed'
                              }`}
                            >
                              <MessageSquare className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Dedicated Follow-ups Section */}
      <FollowUpsSection
        leads={leads}
        followUps={followUps}
        onScheduleFollowUp={scheduleFollowUp}
        onRescheduleFollowUp={rescheduleFollowUp}
        onCompleteFollowUp={completeFollowUp}
        onCancelFollowUp={cancelFollowUp}
      />

      {/* Side Drawer for Business Outreach Details & Timeline */}
      <OutreachDetailDrawer
        lead={selectedLead}
        activities={outreachActivities}
        followUps={followUps}
        onClose={() => setSelectedLeadId(null)}
        onChangePriority={updateLeadPriority}
        onChangeOutreachStatus={updateLeadOutreachStatus}
        onSaveNotes={updateLeadNotes}
        onOpenAddActivity={(id) => openAddActivityFor(id)}
        onOpenWhatsApp={(lead) => setWhatsAppLead(lead)}
        onCompleteFollowUp={completeFollowUp}
        onCancelFollowUp={cancelFollowUp}
      />

      {/* Add Outreach Activity Modal */}
      <AddOutreachActivityModal
        open={addActivityOpen}
        leads={leads}
        initialLeadId={addActivityLeadId}
        onClose={() => setAddActivityOpen(false)}
        onSubmit={addOutreachActivity}
      />

      {/* Frontend-only WhatsApp Composer Modal */}
      <WhatsAppComposerModal
        lead={whatsAppLead}
        onClose={() => setWhatsAppLead(null)}
      />
    </div>
  );
}
