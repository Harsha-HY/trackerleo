import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Check,
  Copy,
  Mail,
  MessageSquare,
  Phone,
  PlusCircle,
  Save,
  X,
} from 'lucide-react';
import {
  BusinessLead,
  FollowUpItem,
  LeadOutreachStatus,
  LeadPriorityLevel,
  OUTREACH_STATUS_OPTIONS,
  OutreachActivityRecord,
} from '../../types/lead';
import {
  classifyFollowUpBucket,
  formatFieldOrFallback,
  getValidWhatsAppDigits,
} from '../../utils/leadUtils';
import { StatusBadge } from './StatusBadge';

interface OutreachDetailDrawerProps {
  lead: BusinessLead | null;
  activities: OutreachActivityRecord[];
  followUps: FollowUpItem[];
  onClose: () => void;
  onChangePriority: (id: string, priority: LeadPriorityLevel) => void;
  onChangeOutreachStatus: (id: string, status: LeadOutreachStatus) => void;
  onSaveNotes: (id: string, notes: string) => void;
  onOpenAddActivity: (leadId: string) => void;
  onOpenWhatsApp: (lead: BusinessLead) => void;
  onCompleteFollowUp: (followUpId: string) => void;
  onCancelFollowUp: (followUpId: string) => void;
}

export function OutreachDetailDrawer({
  lead,
  activities,
  followUps,
  onClose,
  onChangePriority,
  onChangeOutreachStatus,
  onSaveNotes,
  onOpenAddActivity,
  onOpenWhatsApp,
  onCompleteFollowUp,
  onCancelFollowUp,
}: OutreachDetailDrawerProps) {
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSaved, setNotesSaved] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  useEffect(() => {
    setNotesDraft(lead?.notes ?? '');
    setNotesSaved(false);
    setCopiedPhone(false);
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lead, onClose]);

  const leadActivities = useMemo(() => {
    if (!lead) return [];
    return activities
      .filter((a) => a.leadId === lead.id)
      .sort((a, b) => b.contactDate.localeCompare(a.contactDate));
  }, [activities, lead]);

  const leadFollowUps = useMemo(() => {
    if (!lead) return [];
    return followUps
      .filter((f) => f.leadId === lead.id && f.status === 'Scheduled')
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  }, [followUps, lead]);

  const hasValidWhatsApp = Boolean(getValidWhatsAppDigits(lead?.phone));

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSaveNotes = () => {
    if (!lead) return;
    onSaveNotes(lead.id, notesDraft);
    setNotesSaved(true);
    window.setTimeout(() => setNotesSaved(false), 1600);
  };

  return (
    <AnimatePresence>
      {lead && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="outreach-drawer-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="relative z-10 w-full max-w-[520px] h-full bg-white border-l border-[#e3e3e3] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#e3e3e3]">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0099ff]">
                  {formatFieldOrFallback(lead.category)}
                </span>
                <h3
                  id="outreach-drawer-title"
                  className="mt-1 font-display-leo text-[20px] font-semibold text-[#0d0d0d] break-words"
                >
                  {lead.businessName}
                </h3>
                <p className="mt-1 text-[12.5px] text-[#575757]">
                  {formatFieldOrFallback(lead.location)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close outreach detail drawer"
                className="grid place-items-center h-9 w-9 shrink-0 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 px-6 py-3.5 bg-[#f8fafc] border-b border-[#ececec]">
              <button
                type="button"
                onClick={() => onOpenAddActivity(lead.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[12.5px] font-semibold px-4 py-2 transition-colors cursor-pointer"
              >
                <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Outreach Activity</span>
              </button>

              {lead.phone && (
                <a
                  href={`tel:${lead.phone.replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f4f6f8] text-[#0d0d0d] text-[12.5px] font-semibold px-3.5 py-2 transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                  <span>Call</span>
                </a>
              )}

              {lead.email && (
                <a
                  href={`mailto:${lead.email}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-white hover:bg-[#f4f6f8] text-[#0d0d0d] text-[12.5px] font-semibold px-3.5 py-2 transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                  <span>Email</span>
                </a>
              )}

              <button
                type="button"
                disabled={!hasValidWhatsApp}
                title={
                  hasValidWhatsApp
                    ? 'Prepare WhatsApp message'
                    : 'WhatsApp unavailable: no valid phone number on record'
                }
                onClick={() => onOpenWhatsApp(lead)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold transition-colors ${
                  hasValidWhatsApp
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                    : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WhatsApp</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Business & Contact Details */}
              <div className="rounded-2xl border border-[#e3e3e3] bg-[#f9fafb] p-4 space-y-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748b]">Phone</span>
                  <div className="flex items-center gap-2 font-medium text-[#0d0d0d]">
                    <span>{formatFieldOrFallback(lead.phone)}</span>
                    {lead.phone && (
                      <button
                        type="button"
                        onClick={() => handleCopyPhone(lead.phone!)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#e3e3e3] bg-white px-2 py-0.5 text-[11px] text-[#575757] hover:text-[#0099ff] cursor-pointer"
                      >
                        {copiedPhone ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748b]">Email</span>
                  <span className="font-medium text-[#0d0d0d] break-all">
                    {formatFieldOrFallback(lead.email)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748b]">Contact Person</span>
                  <span className="font-medium text-[#0d0d0d]">
                    {formatFieldOrFallback(lead.contactPerson)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748b]">Assigned Employee</span>
                  <span className="font-medium text-[#0d0d0d]">
                    {formatFieldOrFallback(lead.assignedEmployee)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#64748b]">Address</span>
                  <span className="font-medium text-[#0d0d0d] text-right max-w-[260px]">
                    {formatFieldOrFallback(lead.address)}
                  </span>
                </div>
              </div>

              {/* Priority & Status Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                    Current Priority
                  </span>
                  <select
                    value={lead.priority}
                    onChange={(e) =>
                      onChangePriority(lead.id, e.target.value as LeadPriorityLevel)
                    }
                    className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Unverified">Unverified</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                    Outreach Status
                  </span>
                  <select
                    value={lead.outreachStatus}
                    onChange={(e) =>
                      onChangeOutreachStatus(lead.id, e.target.value as LeadOutreachStatus)
                    }
                    className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                  >
                    {OUTREACH_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Follow-up Dates */}
              <section className="space-y-2.5">
                <h4 className="text-[13px] font-semibold text-[#0d0d0d] flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
                  <span>Scheduled Follow-ups</span>
                </h4>
                {leadFollowUps.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] px-4 py-3 text-[12.5px] text-[#64748b]">
                    No follow-ups scheduled for this business.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {leadFollowUps.map((fu) => {
                      const bucket = classifyFollowUpBucket(fu);
                      return (
                        <div
                          key={fu.id}
                          className="rounded-xl border border-[#e3e3e3] bg-white p-3 flex items-center justify-between gap-2 text-[12.5px]"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#0d0d0d] tabular-nums">
                                {fu.followUpDate}
                              </span>
                              <StatusBadge value={bucket} />
                            </div>
                            <p className="mt-0.5 text-[#575757]">
                              {formatFieldOrFallback(fu.notes)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onCompleteFollowUp(fu.id)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 cursor-pointer"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancelFollowUp(fu.id)}
                              className="rounded-lg border border-[#e3e3e3] bg-[#f8fafc] hover:bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-medium text-[#575757] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Chronological Outreach Activity Timeline */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[13px] font-semibold text-[#0d0d0d]">
                    Outreach Activity Timeline
                  </h4>
                  <span className="text-[11px] text-[#64748b]">
                    {leadActivities.length} recorded
                  </span>
                </div>

                {leadActivities.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] px-4 py-6 text-center">
                    <p className="text-[13px] font-medium text-[#0d0d0d]">
                      No outreach activity recorded yet.
                    </p>
                  </div>
                ) : (
                  <ol className="relative border-l-2 border-[#e5e7eb] ml-2.5 pl-5 space-y-4">
                    {leadActivities.map((act) => (
                      <li key={act.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-[#0099ff] ring-4 ring-white"
                        />
                        <div className="rounded-xl border border-[#e3e3e3] bg-white p-3.5 space-y-1.5 text-[12.5px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#0d0d0d]">
                              {act.contactMethod}
                            </span>
                            <span className="text-[11.5px] text-[#64748b] tabular-nums">
                              {act.contactDate}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge value={act.outreachStatus} />
                            {act.nextFollowUpDate && (
                              <span className="text-[11px] text-[#0077ff] font-medium">
                                Follow-up: {act.nextFollowUpDate}
                              </span>
                            )}
                          </div>
                          {act.responseReceived && (
                            <p className="text-[#334155]">
                              <strong>Response:</strong> {act.responseReceived}
                            </p>
                          )}
                          {act.notes && <p className="text-[#575757]">{act.notes}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* Internal Notes */}
              <section>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="outreach-drawer-notes"
                    className="text-[12.5px] font-semibold text-[#0d0d0d]"
                  >
                    Internal Notes
                  </label>
                  <span className="text-[11px] text-[#8a8a8a]">
                    Local workspace state (no backend yet)
                  </span>
                </div>
                <textarea
                  id="outreach-drawer-notes"
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add internal notes for this business..."
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#f9fafb] px-3.5 py-2.5 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[12.5px] font-semibold px-4 py-2 transition-colors cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{notesSaved ? 'Notes Saved' : 'Save Notes'}</span>
                </button>
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
