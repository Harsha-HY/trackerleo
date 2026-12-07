import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  BusinessLead,
  LeadOutreachStatus,
  LeadPriorityLevel,
  LeadWebsiteStatus,
  OUTREACH_STATUS_OPTIONS,
} from '../../types/lead';
import {
  formatFieldOrFallback,
  formatWebsiteVerificationLabel,
  isValidHttpUrl,
} from '../../utils/leadUtils';
import { StatusBadge } from './StatusBadge';

interface LeadDetailDrawerProps {
  lead: BusinessLead | null;
  onClose: () => void;
  onChangePriority: (id: string, priority: LeadPriorityLevel) => void;
  onChangeWebsiteVerification?: (
    id: string,
    websiteStatus: LeadWebsiteStatus,
    syncPriority?: boolean
  ) => void;
  onChangeOutreachStatus: (id: string, status: LeadOutreachStatus) => void;
  onSaveNotes: (id: string, notes: string) => void;
  onRequestDelete: (lead: BusinessLead) => void;
}

const PRIORITY_OPTIONS: LeadPriorityLevel[] = ['High', 'Medium', 'Unverified'];

export function LeadDetailDrawer({
  lead,
  onClose,
  onChangePriority,
  onChangeWebsiteVerification,
  onChangeOutreachStatus,
  onSaveNotes,
  onRequestDelete,
}: LeadDetailDrawerProps) {
  const [notesDraft, setNotesDraft] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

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

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSaveNotes = () => {
    if (!lead) return;
    onSaveNotes(lead.id, notesDraft);
    setNotesSaved(true);
    window.setTimeout(() => setNotesSaved(false), 1800);
  };

  return (
    <AnimatePresence>
      {lead && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-business-name"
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
            className="relative z-10 w-full max-w-[480px] h-full bg-white border-l border-[#e3e3e3] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#e3e3e3]">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0099ff]">
                  {formatFieldOrFallback(lead.category)}
                </span>
                <h3
                  id="drawer-business-name"
                  className="mt-1 font-display-leo text-[20px] font-semibold text-[#0d0d0d] break-words"
                >
                  {lead.businessName}
                </h3>
                <p className="mt-1 text-[12.5px] text-[#575757]">
                  Discovered {formatFieldOrFallback(lead.dateAdded)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close business detail drawer"
                className="grid place-items-center h-9 w-9 shrink-0 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Verification & Classification */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#e3e3e3] bg-[#f9fafb] p-4">
                <div>
                  <p className="text-[11px] font-medium text-[#64748b] mb-1.5">
                    Website Verification
                  </p>
                  <StatusBadge value={formatWebsiteVerificationLabel(lead.websiteStatus)} />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64748b] mb-1.5">Lead Priority</p>
                  <StatusBadge value={lead.priority} />
                </div>
              </div>

              {/* Core Contact & Location Details */}
              <dl className="space-y-3.5 text-[13.5px]">
                <div className="flex items-start justify-between gap-3 py-2 border-b border-[#f1f3f5]">
                  <dt className="text-[#64748b] shrink-0">Phone</dt>
                  <dd className="text-right font-medium text-[#0d0d0d] flex items-center gap-2">
                    <span>{formatFieldOrFallback(lead.phone)}</span>
                    {lead.phone && (
                      <button
                        type="button"
                        onClick={() => handleCopyPhone(lead.phone!)}
                        aria-label="Copy phone number"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#e3e3e3] bg-white px-2 py-1 text-[11px] text-[#575757] hover:text-[#0099ff] cursor-pointer"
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
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3 py-2 border-b border-[#f1f3f5]">
                  <dt className="text-[#64748b] shrink-0">Email</dt>
                  <dd className="text-right font-medium text-[#0d0d0d] break-all">
                    {formatFieldOrFallback(lead.email)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3 py-2 border-b border-[#f1f3f5]">
                  <dt className="text-[#64748b] shrink-0">Location</dt>
                  <dd className="text-right font-medium text-[#0d0d0d]">
                    {formatFieldOrFallback(lead.location)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3 py-2 border-b border-[#f1f3f5]">
                  <dt className="text-[#64748b] shrink-0">Full Address</dt>
                  <dd className="text-right font-medium text-[#0d0d0d] max-w-[270px]">
                    {formatFieldOrFallback(lead.address)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3 py-2 border-b border-[#f1f3f5]">
                  <dt className="text-[#64748b] shrink-0">Website</dt>
                  <dd className="text-right font-medium">
                    {isValidHttpUrl(lead.website) ? (
                      <a
                        href={lead.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0099ff] hover:text-[#0077ff] underline-offset-2 hover:underline break-all"
                      >
                        <span>{lead.website}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-[#64748b]">Not available</span>
                    )}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3 py-2 border-b border-[#f1f3f5]">
                  <dt className="text-[#64748b] shrink-0">Google Maps Source</dt>
                  <dd className="text-right font-medium">
                    {isValidHttpUrl(lead.googleMapsUrl) ? (
                      <a
                        href={lead.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0099ff] hover:text-[#0077ff] hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>Open Google Maps</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-[#64748b]">Not available</span>
                    )}
                  </dd>
                </div>
              </dl>

              {/* Editable Verification, Priority & Outreach Controls */}
              <div className="space-y-3.5">
                {onChangeWebsiteVerification && (
                  <label className="block">
                    <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                      Website Verification Status
                    </span>
                    <select
                      value={lead.websiteStatus}
                      onChange={(e) =>
                        onChangeWebsiteVerification(
                          lead.id,
                          e.target.value as LeadWebsiteStatus,
                          true
                        )
                      }
                      className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                    >
                      <option value="No Website">No Website (moves to High Priority)</option>
                      <option value="Has Website">Has Website (moves to Medium Priority)</option>
                      <option value="Unknown">Not verified (moves to Unverified)</option>
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-[12px] font-semibold text-[#0d0d0d] mb-1.5">
                      Lead Priority
                    </span>
                    <select
                      value={lead.priority}
                      onChange={(e) =>
                        onChangePriority(lead.id, e.target.value as LeadPriorityLevel)
                      }
                      className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:outline-none"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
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
                      {OUTREACH_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {/* Notes Editor */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="drawer-lead-notes"
                    className="text-[12px] font-semibold text-[#0d0d0d]"
                  >
                    Notes
                  </label>
                  <span className="text-[11px] text-[#8a8a8a]">
                    Local session state (no backend yet)
                  </span>
                </div>
                <textarea
                  id="drawer-lead-notes"
                  rows={4}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add outreach context, website observations or follow-up notes..."
                  className="w-full rounded-xl border border-[#e3e3e3] bg-[#f9fafb] px-3.5 py-2.5 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                />
                <div className="mt-2.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[12.5px] font-semibold px-4 py-2 transition-colors cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{notesSaved ? 'Notes Saved' : 'Save Notes'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestDelete(lead)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[12.5px] font-semibold px-4 py-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete Lead</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
