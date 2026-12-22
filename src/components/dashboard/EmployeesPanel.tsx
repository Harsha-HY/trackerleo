import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  History,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useLeadsWorkspace } from '../../context/LeadsContext';
import { DASHBOARD_NAV_META } from '../../data/dashboardData';
import { DashboardNavId } from '../../types/dashboard';
import {
  BusinessLead,
  EmployeeDetailsBundle,
  EmployeeProfile,
  LeadOutreachStatus,
  LeadPriorityLevel,
  OUTREACH_STATUS_OPTIONS,
} from '../../types/lead';
import { formatFieldOrFallback, formatIstDateTime } from '../../utils/leadUtils';
import { LeadDetailDrawer } from './LeadDetailDrawer';
import { PageHeader } from './PageHeader';
import { StatusBadge } from './StatusBadge';

interface EmployeesPanelProps {
  onNavigate?: (nav: DashboardNavId) => void;
  initialSelectedEmployeeId?: string | null;
  openAddTrigger?: number;
  onClearInitialSelection?: () => void;
}

type ProfileTab = 'leads' | 'outreach' | 'followups' | 'history';

interface EmployeeFormState {
  name: string;
  email: string;
  password: string;
  roleTitle: string;
  phone: string;
  notes: string;
  isActive: boolean;
}

const EMPTY_FORM: EmployeeFormState = {
  name: '',
  email: '',
  password: '',
  roleTitle: 'Client Outreach Executive',
  phone: '',
  notes: '',
  isActive: true,
};

export function EmployeesPanel({
  onNavigate,
  initialSelectedEmployeeId = null,
  openAddTrigger = 0,
  onClearInitialSelection,
}: EmployeesPanelProps) {
  const {
    leads,
    outreachActivities,
    followUps,
    employees,
    refreshWorkspaceData,
    createEmployeeProfile,
    updateEmployeeProfile,
    deleteEmployeeProfile,
    assignLeadsToEmployee,
    fetchEmployeeDetails,
    updateLeadDetails,
    updateLeadAssignee,
    updateLeadPriority,
    updateLeadWebsiteVerification,
    updateLeadOutreachStatus,
    updateLeadNotes,
    deleteLead,
    completeFollowUp,
  } = useLeadsWorkspace();

  const meta = DASHBOARD_NAV_META.employees;

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeProfile | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [showPw, setShowPw] = useState(false);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [inspectedEmployeeId, setInspectedEmployeeId] = useState<string | null>(
    initialSelectedEmployeeId
  );
  const [profileTab, setProfileTab] = useState<ProfileTab>('leads');
  const [profileDetails, setProfileDetails] = useState<EmployeeDetailsBundle | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSearch, setProfileSearch] = useState('');

  const [assignModalEmp, setAssignModalEmp] = useState<EmployeeProfile | null>(null);
  const [assignOnlyUnassigned, setAssignOnlyUnassigned] = useState(true);
  const [assignSearch, setAssignSearch] = useState('');
  const [assignSelectedIds, setAssignSelectedIds] = useState<Set<string>>(new Set());
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  const [pendingDeleteEmp, setPendingDeleteEmp] = useState<EmployeeProfile | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (initialSelectedEmployeeId) {
      setInspectedEmployeeId(initialSelectedEmployeeId);
      setProfileTab('leads');
    }
  }, [initialSelectedEmployeeId]);

  useEffect(() => {
    if (openAddTrigger > 0) {
      setEditingEmployee(null);
      setForm(EMPTY_FORM);
      setFormError(null);
      setFormModalOpen(true);
    }
  }, [openAddTrigger]);

  // Keep inspected employee profile synchronized with live backend changes
  useEffect(() => {
    if (!inspectedEmployeeId) {
      setProfileDetails(null);
      return;
    }
    let active = true;
    setProfileLoading(true);
    void fetchEmployeeDetails(inspectedEmployeeId).then((res) => {
      if (!active) return;
      setProfileLoading(false);
      if (res.ok) {
        setProfileDetails(res.data);
      }
    });
    return () => {
      active = false;
    };
    // Re-sync whenever workspace state changes too
  }, [inspectedEmployeeId, leads, outreachActivities, followUps, employees, fetchEmployeeDetails]);

  const unassignedLeadsCount = useMemo(
    () => leads.filter((l) => !l.assignedEmployeeId && !l.assignedEmployee).length,
    [leads]
  );

  const assignedLeadsCount = leads.length - unassignedLeadsCount;

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (statusFilter === 'active' && !emp.isActive) return false;
      if (statusFilter === 'paused' && emp.isActive) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.roleTitle.toLowerCase().includes(q) ||
        (emp.phone ?? '').toLowerCase().includes(q)
      );
    });
  }, [employees, searchQuery, statusFilter]);

  const openAddEmployeeModal = () => {
    setEditingEmployee(null);
    setForm(EMPTY_FORM);
    setShowPw(false);
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditEmployeeModal = (emp: EmployeeProfile) => {
    setEditingEmployee(emp);
    setForm({
      name: emp.name,
      email: emp.email,
      password: '',
      roleTitle: emp.roleTitle,
      phone: emp.phone ?? '',
      notes: emp.notes ?? '',
      isActive: emp.isActive,
    });
    setShowPw(false);
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleSaveEmployee = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError('Employee name must be at least 2 characters.');
      return;
    }
    if (!editingEmployee && form.password.length < 4) {
      setFormError('Set a login password of at least 4 characters.');
      return;
    }
    if (editingEmployee && form.password && form.password.length < 4) {
      setFormError('New password must be at least 4 characters.');
      return;
    }

    setFormSubmitting(true);
    if (editingEmployee) {
      const res = await updateEmployeeProfile(editingEmployee.id, {
        name: form.name.trim(),
        email: form.email.trim(),
        ...(form.password ? { password: form.password } : {}),
        roleTitle: form.roleTitle.trim() || 'Client Outreach Executive',
        phone: form.phone.trim() || null,
        notes: form.notes.trim(),
        isActive: form.isActive,
      });
      setFormSubmitting(false);
      if (!res.ok) {
        setFormError(res.error ?? 'Could not update employee.');
        return;
      }
      setFormModalOpen(false);
      setBanner({ type: 'success', text: `Updated profile for ${form.name.trim()}.` });
    } else {
      const res = await createEmployeeProfile({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        roleTitle: form.roleTitle.trim() || 'Client Outreach Executive',
        phone: form.phone.trim() || null,
        notes: form.notes.trim(),
      });
      setFormSubmitting(false);
      if (!res.ok || !res.employee) {
        setFormError(res.error ?? 'Could not create employee profile.');
        return;
      }
      setFormModalOpen(false);
      setBanner({
        type: 'success',
        text: `Created employee account for ${res.employee.name} (${res.employee.email}). You can now assign clients or inspect their dashboard.`,
      });
    }
  };

  const handleToggleEmployeeActive = async (emp: EmployeeProfile) => {
    const res = await updateEmployeeProfile(emp.id, { isActive: !emp.isActive });
    if (!res.ok) {
      setBanner({ type: 'error', text: res.error ?? 'Failed to update status.' });
      return;
    }
    setBanner({
      type: 'success',
      text: `${emp.name} is now ${!emp.isActive ? 'Active (can sign in)' : 'Paused (sign-in disabled)'}.`,
    });
  };

  const handleDeleteEmployee = async () => {
    if (!pendingDeleteEmp) return;
    const emp = pendingDeleteEmp;
    setPendingDeleteEmp(null);
    const res = await deleteEmployeeProfile(emp.id);
    if (!res.ok) {
      setBanner({ type: 'error', text: res.error ?? 'Failed to delete employee.' });
      return;
    }
    if (inspectedEmployeeId === emp.id) {
      setInspectedEmployeeId(null);
      onClearInitialSelection?.();
    }
    setBanner({
      type: 'success',
      text: `Removed ${emp.name}. Previously assigned leads were preserved as unassigned.`,
    });
  };

  const openAssignModal = (emp: EmployeeProfile) => {
    setAssignModalEmp(emp);
    setAssignOnlyUnassigned(true);
    setAssignSearch('');
    setAssignSelectedIds(new Set());
  };

  const assignableLeads = useMemo(() => {
    if (!assignModalEmp) return [];
    const q = assignSearch.trim().toLowerCase();
    return leads.filter((lead) => {
      if (assignModalEmp && lead.assignedEmployeeId === assignModalEmp.id) return false;
      if (assignOnlyUnassigned && (lead.assignedEmployeeId || lead.assignedEmployee)) return false;
      if (!q) return true;
      return (
        lead.businessName.toLowerCase().includes(q) ||
        lead.category.toLowerCase().includes(q) ||
        lead.location.toLowerCase().includes(q) ||
        (lead.sourcePdfName ?? '').toLowerCase().includes(q)
      );
    });
  }, [leads, assignModalEmp, assignOnlyUnassigned, assignSearch]);

  const handleConfirmAssign = async () => {
    if (!assignModalEmp || assignSelectedIds.size === 0) return;
    setAssignSubmitting(true);
    const count = assignSelectedIds.size;
    const res = await assignLeadsToEmployee(Array.from(assignSelectedIds), assignModalEmp.id);
    setAssignSubmitting(false);
    if (!res.ok) {
      setBanner({ type: 'error', text: res.error ?? 'Failed to assign leads.' });
      return;
    }
    setBanner({
      type: 'success',
      text: `Assigned ${count} business client(s) to ${assignModalEmp.name}. Their dashboard updates immediately.`,
    });
    setAssignModalEmp(null);
  };

  const handleCopyEmail = async (emp: EmployeeProfile) => {
    try {
      await navigator.clipboard.writeText(emp.email);
      setCopiedEmailId(emp.id);
      window.setTimeout(() => setCopiedEmailId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  // Use live context slices for inspected employee so instant local updates reflect immediately too
  const inspectedEmployee = useMemo(
    () =>
      employees.find((e) => e.id === inspectedEmployeeId) ?? profileDetails?.employee ?? null,
    [employees, inspectedEmployeeId, profileDetails]
  );

  const inspectedLeads = useMemo(() => {
    if (!inspectedEmployeeId) return [];
    const base = leads.filter((l) => l.assignedEmployeeId === inspectedEmployeeId);
    const q = profileSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (l) =>
        l.businessName.toLowerCase().includes(q) ||
        l.location.toLowerCase().includes(q) ||
        (l.phone ?? '').toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
    );
  }, [leads, inspectedEmployeeId, profileSearch]);

  const inspectedOutreach = useMemo(() => {
    if (!inspectedEmployeeId) return [];
    const ids = new Set(
      leads.filter((l) => l.assignedEmployeeId === inspectedEmployeeId).map((l) => l.id)
    );
    return outreachActivities.filter((o) => ids.has(o.leadId));
  }, [leads, outreachActivities, inspectedEmployeeId]);

  const inspectedFollowUps = useMemo(() => {
    if (!inspectedEmployeeId) return [];
    const ids = new Set(
      leads.filter((l) => l.assignedEmployeeId === inspectedEmployeeId).map((l) => l.id)
    );
    return followUps.filter((f) => ids.has(f.leadId));
  }, [leads, followUps, inspectedEmployeeId]);

  const leadNameMap = useMemo(() => {
    const map = new Map<string, BusinessLead>();
    leads.forEach((l) => map.set(l.id, l));
    return map;
  }, [leads]);

  // ------------------------------------------------------------
  // VIEW 2: FULL EMPLOYEE PROFILE & WORKSPACE DATA VIEW
  // ------------------------------------------------------------
  if (inspectedEmployeeId && inspectedEmployee) {
    const st = inspectedEmployee.stats;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setInspectedEmployeeId(null);
              onClearInitialSelection?.();
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#e3e3e3] bg-white px-4 py-2 text-[13px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Employees</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshWorkspaceData()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${profileLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Sync Live Data</span>
            </button>
            <button
              type="button"
              onClick={() => openEditEmployeeModal(inspectedEmployee)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile / Password</span>
            </button>
            <button
              type="button"
              onClick={() => openAssignModal(inspectedEmployee)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assign Clients</span>
            </button>
          </div>
        </div>

        {banner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[13px] ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Employee Profile Summary Card */}
        <section className="rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-[0_6px_24px_-12px_rgba(0,0,0,0.08)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="grid place-items-center h-14 w-14 shrink-0 rounded-2xl bg-[#0099ff]/12 text-[#0077ff] font-display-leo text-[20px] font-bold">
                {inspectedEmployee.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('')}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-display-leo text-[22px] font-bold text-[#0d0d0d]">
                    {inspectedEmployee.name}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      inspectedEmployee.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {inspectedEmployee.isActive ? 'Active Access' : 'Paused'}
                  </span>
                </div>
                <p className="text-[13.5px] font-medium text-[#575757] mt-0.5">
                  {inspectedEmployee.roleTitle}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-[#575757]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    <span className="font-mono text-[#0d0d0d]">{inspectedEmployee.email}</span>
                  </span>
                  {inspectedEmployee.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                      <span>{inspectedEmployee.phone}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[#64748b]">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Joined {formatIstDateTime(inspectedEmployee.createdAt)}</span>
                  </span>
                </div>
                {inspectedEmployee.notes && (
                  <p className="mt-2 text-[12.5px] text-[#64748b]">
                    Notes: {inspectedEmployee.notes}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#e3e3e3] bg-[#f8fafc] px-4 py-3 text-[12px] text-[#575757]">
              <p className="font-semibold text-[#0d0d0d]">Real-time Two-Way Sync Active</p>
              <p className="mt-0.5">
                Any edits you make here appear on {inspectedEmployee.name}&apos;s dashboard, and
                their calls/updates appear here live.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Assigned Clients', value: inspectedLeads.length, tone: 'text-[#0d0d0d]' },
              {
                label: 'High Priority',
                value: inspectedLeads.filter((l) => l.priority === 'High').length,
                tone: 'text-amber-600',
              },
              {
                label: 'Contacted',
                value: inspectedLeads.filter((l) => l.outreachStatus !== 'Not Contacted').length,
                tone: 'text-indigo-600',
              },
              {
                label: 'Interested',
                value: inspectedLeads.filter((l) => l.outreachStatus === 'Interested').length,
                tone: 'text-[#0099ff]',
              },
              {
                label: 'Converted',
                value: inspectedLeads.filter((l) => l.outreachStatus === 'Converted').length,
                tone: 'text-emerald-600',
              },
              {
                label: 'Follow-ups',
                value: inspectedFollowUps.filter((f) => f.status === 'Scheduled').length,
                tone: 'text-[#0d0d0d]',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-[#ececec] bg-[#fafbfc] p-3.5"
              >
                <p className="text-[11.5px] font-medium text-[#64748b]">{kpi.label}</p>
                <p className={`mt-1.5 font-display-leo text-[22px] font-bold ${kpi.tone}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
          {st.conversionRate > 0 && (
            <p className="mt-3 text-[12px] text-[#575757]">
              Current Conversion Rate: <strong className="text-[#0d0d0d]">{st.conversionRate}%</strong>
            </p>
          )}
        </section>

        {/* Sub-Tabs for Employee's Complete Workspace */}
        <section className="rounded-3xl border border-[#e3e3e3] bg-white overflow-hidden shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#ececec] bg-[#fafbfc]">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'leads' as ProfileTab,
                    label: `Assigned Clients (${inspectedLeads.length})`,
                    icon: Building2,
                  },
                  {
                    id: 'outreach' as ProfileTab,
                    label: `Outreach History (${inspectedOutreach.length})`,
                    icon: MessageSquare,
                  },
                  {
                    id: 'followups' as ProfileTab,
                    label: `Follow-ups (${inspectedFollowUps.length})`,
                    icon: CalendarClock,
                  },
                  {
                    id: 'history' as ProfileTab,
                    label: `Full History (${profileDetails?.activities.length ?? 0})`,
                    icon: History,
                  },
                ]
              ).map((tab) => {
                const Icon = tab.icon;
                const active = profileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProfileTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0d0d0d] text-white'
                        : 'bg-white border border-[#e3e3e3] text-[#575757] hover:text-[#0d0d0d]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {profileTab === 'leads' && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8a8a8a]" />
                <input
                  type="search"
                  value={profileSearch}
                  onChange={(e) => setProfileSearch(e.target.value)}
                  placeholder="Filter employee clients..."
                  className="w-full rounded-full border border-[#e3e3e3] bg-white pl-8 pr-3 py-1.5 text-[12.5px] focus:border-[#0099ff] focus:outline-none"
                />
              </div>
            )}
          </div>

          {profileTab === 'leads' && (
            <>
              {inspectedLeads.length === 0 ? (
                <div className="p-12 text-center">
                  <Building2 className="mx-auto h-9 w-9 text-[#94a3b8]" />
                  <p className="mt-3 font-semibold text-[#0d0d0d]">
                    No clients assigned to {inspectedEmployee.name} yet
                  </p>
                  <p className="mt-1 text-[13px] text-[#575757]">
                    Click Assign Clients above to route business leads directly to their dashboard.
                  </p>
                  <button
                    type="button"
                    onClick={() => openAssignModal(inspectedEmployee)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-5 py-2 text-[13px] font-semibold cursor-pointer"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Assign Clients Now</span>
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#ececec] bg-[#fafbfc] text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                        <th className="py-3 px-4">Business Name</th>
                        <th className="py-3 px-3">Phone</th>
                        <th className="py-3 px-3">Location</th>
                        <th className="py-3 px-3">Website</th>
                        <th className="py-3 px-3">Priority</th>
                        <th className="py-3 px-3">Outreach Status</th>
                        <th className="py-3 px-3">Next Follow-up</th>
                        <th className="py-3 px-4 text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f5] text-[13px]">
                      {inspectedLeads.map((lead) => (
                        <tr
                          key={lead.id}
                          onClick={() => setSelectedLeadId(lead.id)}
                          className="hover:bg-[#f8fbff] cursor-pointer"
                        >
                          <td className="py-3 px-4 font-semibold text-[#0d0d0d]">
                            <div>{lead.businessName}</div>
                            <div className="text-[11px] font-normal text-[#64748b]">
                              {lead.category}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-[#575757]">
                            {formatFieldOrFallback(lead.phone)}
                          </td>
                          <td className="py-3 px-3 text-[#575757]">
                            {formatFieldOrFallback(lead.location)}
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge value={lead.websiteStatus} />
                          </td>
                          <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                            <select
                              value={lead.priority}
                              onChange={(e) =>
                                updateLeadPriority(lead.id, e.target.value as LeadPriorityLevel)
                              }
                              className="rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[12px]"
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Unverified">Unverified</option>
                            </select>
                          </td>
                          <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                            <select
                              value={lead.outreachStatus}
                              onChange={(e) =>
                                updateLeadOutreachStatus(
                                  lead.id,
                                  e.target.value as LeadOutreachStatus
                                )
                              }
                              className="rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[12px]"
                            >
                              {OUTREACH_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3 text-[#575757] tabular-nums">
                            {lead.nextFollowUpDate ?? 'None'}
                          </td>
                          <td
                            className="py-3 px-4 text-right space-x-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedLeadId(lead.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#e3e3e3] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>Edit / Details</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateLeadAssignee(lead.id, null)}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11.5px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <span>Unassign</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {profileTab === 'outreach' && (
            <div className="divide-y divide-[#f1f3f5]">
              {inspectedOutreach.length === 0 ? (
                <div className="p-12 text-center text-[13.5px] text-[#575757]">
                  No outreach activities logged by {inspectedEmployee.name} yet.
                </div>
              ) : (
                inspectedOutreach.map((act) => {
                  const lead = leadNameMap.get(act.leadId);
                  return (
                    <div key={act.id} className="p-4 sm:px-6 flex flex-wrap justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#0d0d0d] text-[13.5px]">
                            {lead?.businessName ?? 'Business Lead'}
                          </span>
                          <span className="rounded-full bg-[#0099ff]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0077ff]">
                            {act.contactMethod}
                          </span>
                          <StatusBadge value={act.outreachStatus} />
                        </div>
                        {act.responseReceived && (
                          <p className="mt-1 text-[12.5px] text-[#0d0d0d]">
                            Response: {act.responseReceived}
                          </p>
                        )}
                        {act.notes && (
                          <p className="mt-0.5 text-[12px] text-[#575757]">{act.notes}</p>
                        )}
                      </div>
                      <div className="text-right text-[12px] text-[#64748b] tabular-nums">
                        <div>{formatIstDateTime(act.createdAt)}</div>
                        {act.actorName && <div>Logged by {act.actorName}</div>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {profileTab === 'followups' && (
            <div className="divide-y divide-[#f1f3f5]">
              {inspectedFollowUps.length === 0 ? (
                <div className="p-12 text-center text-[13.5px] text-[#575757]">
                  No follow-ups scheduled for {inspectedEmployee.name}&apos;s clients yet.
                </div>
              ) : (
                inspectedFollowUps.map((fu) => {
                  const lead = leadNameMap.get(fu.leadId);
                  return (
                    <div
                      key={fu.id}
                      className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#0d0d0d] text-[13.5px]">
                            {lead?.businessName ?? 'Business Lead'}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              fu.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : fu.status === 'Cancelled'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {fu.status}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#575757] mt-0.5">
                          Scheduled: <strong>{fu.followUpDate}</strong>
                          {fu.notes ? ` • ${fu.notes}` : ''}
                        </p>
                      </div>
                      {fu.status === 'Scheduled' && (
                        <button
                          type="button"
                          onClick={() => completeFollowUp(fu.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Completed</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {profileTab === 'history' && (
            <div className="divide-y divide-[#f1f3f5]">
              {(profileDetails?.activities ?? []).length === 0 ? (
                <div className="p-12 text-center text-[13.5px] text-[#575757]">
                  No activity history recorded for {inspectedEmployee.name} yet.
                </div>
              ) : (
                (profileDetails?.activities ?? []).map((act) => (
                  <div
                    key={act.id}
                    className="p-4 sm:px-6 flex flex-wrap items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#0d0d0d] text-[13.5px]">
                          {act.title}
                        </span>
                        <span className="rounded-md bg-[#f4f6f8] border border-[#e3e3e3] px-2 py-0.5 text-[10.5px] font-medium text-[#575757]">
                          {act.meta}
                        </span>
                        {act.actorName && (
                          <span className="rounded-md bg-[#0099ff]/10 px-2 py-0.5 text-[10.5px] font-medium text-[#0077ff]">
                            {act.actorName}
                            {act.actorRole === 'admin' ? ' (Admin)' : ''}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[12.5px] text-[#575757]">{act.description}</p>
                    </div>
                    <span className="shrink-0 text-[11.5px] text-[#64748b] tabular-nums">
                      {act.createdAt ? formatIstDateTime(act.createdAt) : act.timestamp}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* Modals inside detail view */}
        <LeadDetailDrawer
          lead={selectedLead}
          onClose={() => setSelectedLeadId(null)}
          onChangePriority={updateLeadPriority}
          onChangeWebsiteVerification={updateLeadWebsiteVerification}
          onChangeOutreachStatus={updateLeadOutreachStatus}
          onSaveNotes={updateLeadNotes}
          onUpdateDetails={updateLeadDetails}
          onChangeAssignee={(leadId, empId) => void updateLeadAssignee(leadId, empId)}
          onRequestDelete={(lead) => {
            deleteLead(lead.id);
            setSelectedLeadId(null);
          }}
        />
        {renderFormModal()}
        {renderAssignModal()}
      </div>
    );
  }

  // ------------------------------------------------------------
  // SHARED MODALS HELPERS
  // ------------------------------------------------------------
  function renderFormModal() {
    if (!formModalOpen) return null;
    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="employee-form-title"
      >
        <div
          onClick={() => setFormModalOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        />
        <div className="relative z-10 w-full max-w-[480px] rounded-3xl border border-[#e3e3e3] bg-white p-6 sm:p-7 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <h3
              id="employee-form-title"
              className="font-display-leo text-[20px] font-semibold text-[#0d0d0d]"
            >
              {editingEmployee ? 'Edit Employee Profile' : 'Add New Employee'}
            </h3>
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="grid place-items-center h-8 w-8 rounded-full bg-[#f1f5f9] text-[#0d0d0d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-[13px] text-[#575757]">
            {editingEmployee
              ? 'Update profile info, reset login password, or manage access.'
              : 'Create login credentials so this employee can sign in to manage assigned clients.'}
          </p>

          {formError && (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-800">
              {formError}
            </div>
          )}

          <form onSubmit={(e) => void handleSaveEmployee(e)} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                  Role / Title
                </span>
                <input
                  type="text"
                  value={form.roleTitle}
                  onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                  placeholder="Client Outreach Executive"
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                Login Email *
              </span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="employee@leoaxis.com"
                className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                {editingEmployee ? 'Reset Password (optional)' : 'Login Password *'}
              </span>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required={!editingEmployee}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={
                    editingEmployee
                      ? 'Leave blank to keep existing password'
                      : 'Minimum 4 characters'
                  }
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] pl-3 pr-10 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#737373] cursor-pointer"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                  Phone Number
                </span>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98..."
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                />
              </label>

              {editingEmployee && (
                <label className="flex items-center gap-2.5 pt-6 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-[#d4d4d8] text-[#0099ff]"
                  />
                  <span className="text-[13px] font-medium text-[#0d0d0d]">
                    Account Active
                  </span>
                </label>
              )}
            </div>

            <label className="block">
              <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1">
                Territory / Notes
              </span>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Assigned cities, sectors, or outreach instructions..."
                className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] px-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
              />
            </label>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formSubmitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-5 py-2 text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
              >
                {formSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editingEmployee ? 'Save Profile' : 'Create Employee Account'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  function renderAssignModal() {
    if (!assignModalEmp) return null;
    const allVisibleSelected =
      assignableLeads.length > 0 && assignableLeads.every((l) => assignSelectedIds.has(l.id));

    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-leads-title"
      >
        <div
          onClick={() => setAssignModalEmp(null)}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        />
        <div className="relative z-10 w-full max-w-[640px] max-h-[85vh] flex flex-col rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                id="assign-leads-title"
                className="font-display-leo text-[20px] font-semibold text-[#0d0d0d]"
              >
                Assign Clients to {assignModalEmp.name}
              </h3>
              <p className="mt-0.5 text-[13px] text-[#575757]">
                Selected businesses immediately link to {assignModalEmp.name}&apos;s dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAssignModalEmp(null)}
              className="grid place-items-center h-8 w-8 rounded-full bg-[#f1f5f9] text-[#0d0d0d] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#8a8a8a]" />
              <input
                type="search"
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                placeholder="Search business, city, PDF source..."
                className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] pl-8 pr-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#0d0d0d] cursor-pointer">
              <input
                type="checkbox"
                checked={assignOnlyUnassigned}
                onChange={(e) => setAssignOnlyUnassigned(e.target.checked)}
                className="h-4 w-4 rounded border-[#d4d4d8] text-[#0099ff]"
              />
              <span>Unassigned Only</span>
            </label>

            {assignableLeads.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (allVisibleSelected) {
                    setAssignSelectedIds(new Set());
                  } else {
                    setAssignSelectedIds(new Set(assignableLeads.map((l) => l.id)));
                  }
                }}
                className="text-[12px] font-semibold text-[#0077ff] hover:underline cursor-pointer"
              >
                {allVisibleSelected ? 'Clear All' : `Select All (${assignableLeads.length})`}
              </button>
            )}
          </div>

          <div className="mt-4 flex-1 overflow-y-auto rounded-2xl border border-[#e3e3e3] divide-y divide-[#f1f3f5]">
            {assignableLeads.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#575757]">
                No matching leads available. Uncheck &ldquo;Unassigned Only&rdquo; to reassign leads
                from other employees.
              </div>
            ) : (
              assignableLeads.map((lead) => {
                const checked = assignSelectedIds.has(lead.id);
                return (
                  <label
                    key={lead.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#f8fbff] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = new Set(assignSelectedIds);
                          if (e.target.checked) next.add(lead.id);
                          else next.delete(lead.id);
                          setAssignSelectedIds(next);
                        }}
                        className="h-4 w-4 rounded border-[#d4d4d8] text-[#0099ff]"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[13px] text-[#0d0d0d] truncate">
                          {lead.businessName}
                        </p>
                        <p className="text-[11.5px] text-[#575757] truncate">
                          {lead.category} • {lead.location}
                          {lead.sourcePdfName ? ` • ${lead.sourcePdfName}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {lead.assignedEmployee && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          Owner: {lead.assignedEmployee}
                        </span>
                      )}
                      <StatusBadge value={lead.priority} />
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#ececec] flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-[#575757]">
              {assignSelectedIds.size} client(s) selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAssignModalEmp(null)}
                className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={assignSelectedIds.size === 0 || assignSubmitting}
                onClick={() => void handleConfirmAssign()}
                className="inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-5 py-2 text-[13px] font-semibold disabled:opacity-50 cursor-pointer"
              >
                {assignSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Assign to {assignModalEmp.name}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------
  // VIEW 1: ALL EMPLOYEES ROSTER
  // ------------------------------------------------------------
  return (
    <div className="space-y-6">
      <PageHeader
        title={meta.title}
        subtitle={meta.description}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('all-leads')}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#0d0d0d] hover:bg-[#f4f6f8] cursor-pointer"
              >
                <Building2 className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
                <span>Assign from All Leads</span>
              </button>
            )}
            <button
              type="button"
              onClick={openAddEmployeeModal}
              className="inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-5 py-2.5 text-[13.5px] font-semibold transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Employee</span>
            </button>
          </div>
        }
      />

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[13px] ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Team KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Employees',
            value: employees.length,
            icon: Users,
            tone: 'text-[#0d0d0d]',
          },
          {
            label: 'Active Logins',
            value: employees.filter((e) => e.isActive).length,
            icon: ShieldCheck,
            tone: 'text-emerald-600',
          },
          {
            label: 'Assigned Leads',
            value: assignedLeadsCount,
            icon: UserCheck,
            tone: 'text-[#0099ff]',
          },
          {
            label: 'Unassigned Leads',
            value: unassignedLeadsCount,
            icon: Award,
            tone: 'text-amber-600',
          },
        ].map((item) => {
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

      {/* Filter Bar */}
      <section className="rounded-2xl border border-[#e3e3e3] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a8a8a]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search employees by name, email, role..."
            className="w-full rounded-xl border border-[#e3e3e3] bg-[#fafafa] pl-9 pr-3 py-2 text-[13px] focus:border-[#0099ff] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'paused', label: 'Paused' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-[#0d0d0d] text-white'
                  : 'bg-[#f4f6f8] text-[#575757] hover:text-[#0d0d0d]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Employees Roster */}
      {employees.length === 0 ? (
        <section className="rounded-3xl border border-[#e3e3e3] bg-white px-6 py-16 text-center shadow-[0_6px_28px_-14px_rgba(0,0,0,0.08)]">
          <div className="mx-auto mb-5 grid place-items-center h-16 w-16 rounded-2xl bg-[#0099ff]/10 text-[#0099ff] border border-[#0099ff]/20">
            <Users className="h-7 w-7" aria-hidden="true" />
          </div>
          <h3 className="font-display-leo text-[22px] font-semibold text-[#0d0d0d]">
            No employee accounts yet
          </h3>
          <p className="mt-2 max-w-[480px] mx-auto text-[14px] text-[#575757] leading-relaxed">
            Create employee profiles with their own login email &amp; password. You can add as many
            employees as you want, assign specific clients to each, and inspect their entire
            progress live from here.
          </p>
          <button
            type="button"
            onClick={openAddEmployeeModal}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-6 py-3 text-[14px] font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add First Employee</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredEmployees.map((emp) => (
            <article
              key={emp.id}
              className="rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-[0_4px_22px_-12px_rgba(0,0,0,0.07)] hover:border-[#0099ff]/40 transition-colors flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="grid place-items-center h-12 w-12 shrink-0 rounded-2xl bg-[#0099ff]/10 text-[#0077ff] font-display-leo text-[16px] font-bold">
                      {emp.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase() ?? '')
                        .join('')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d] truncate">
                          {emp.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            emp.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {emp.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#575757]">{emp.roleTitle}</p>
                      <div className="mt-1.5 flex items-center gap-2 text-[12px] text-[#575757]">
                        <span className="font-mono truncate">{emp.email}</span>
                        <button
                          type="button"
                          onClick={() => void handleCopyEmail(emp)}
                          title="Copy employee login email"
                          className="p-1 rounded-md hover:bg-[#f1f5f9] text-[#64748b] hover:text-[#0099ff] cursor-pointer"
                        >
                          {copiedEmailId === emp.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditEmployeeModal(emp)}
                      title="Edit profile or password"
                      className="p-2 rounded-xl text-[#575757] hover:text-[#0099ff] hover:bg-[#f4f6f8] cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteEmp(emp)}
                      title="Delete employee profile"
                      className="p-2 rounded-xl text-[#575757] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Employee Live Performance Stats */}
                <div className="mt-5 grid grid-cols-5 gap-2 text-center">
                  {[
                    { label: 'Assigned', val: emp.stats.assignedLeadsCount },
                    { label: 'Contacted', val: emp.stats.contactedCount },
                    { label: 'Interested', val: emp.stats.interestedCount },
                    { label: 'Converted', val: emp.stats.convertedCount },
                    { label: 'Due', val: emp.stats.followUpsDueCount },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="rounded-xl border border-[#ececec] bg-[#fafbfc] py-2 px-1"
                    >
                      <div className="font-display-leo text-[17px] font-bold text-[#0d0d0d]">
                        {s.val}
                      </div>
                      <div className="text-[10.5px] text-[#64748b]">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#f1f3f5] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleEmployeeActive(emp)}
                  className="text-[12px] font-medium text-[#575757] hover:text-[#0d0d0d] cursor-pointer"
                >
                  {emp.isActive ? 'Pause Login' : 'Enable Login'}
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAssignModal(emp)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f4f6f8] px-3.5 py-2 text-[12px] font-semibold text-[#0d0d0d] cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#0099ff]" />
                    <span>Assign Clients</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedEmployeeId(emp.id);
                      setProfileTab('leads');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-4 py-2 text-[12px] font-semibold transition-colors cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Profile &amp; Data</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDeleteEmp && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={() => setPendingDeleteEmp(null)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-[400px] rounded-2xl border border-[#e3e3e3] bg-white p-6 shadow-2xl">
            <h3 className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
              Remove Employee Account
            </h3>
            <p className="mt-2 text-[13.5px] text-[#575757] leading-relaxed">
              Delete <strong className="text-[#0d0d0d]">{pendingDeleteEmp.name}</strong> (
              {pendingDeleteEmp.email})? They will no longer be able to log in. Any assigned
              business leads will safely remain in your workspace as Unassigned.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteEmp(null)}
                className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteEmployee()}
                className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                Delete Employee
              </button>
            </div>
          </div>
        </div>
      )}

      {renderFormModal()}
      {renderAssignModal()}
    </div>
  );
}
