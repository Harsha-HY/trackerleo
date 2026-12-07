import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, PlusCircle, X } from 'lucide-react';
import { NewOutreachActivityInput } from '../../context/LeadsContext';
import {
  BusinessLead,
  CONTACT_METHOD_OPTIONS,
  LeadOutreachStatus,
  OUTREACH_STATUS_OPTIONS,
  OutreachContactMethod,
} from '../../types/lead';
import { getTodayIsoDate } from '../../utils/leadUtils';

interface AddOutreachActivityModalProps {
  open: boolean;
  leads: BusinessLead[];
  initialLeadId?: string | null;
  onClose: () => void;
  onSubmit: (input: NewOutreachActivityInput) => boolean;
}

export function AddOutreachActivityModal({
  open,
  leads,
  initialLeadId,
  onClose,
  onSubmit,
}: AddOutreachActivityModalProps) {
  const [leadId, setLeadId] = useState('');
  const [contactMethod, setContactMethod] = useState<OutreachContactMethod>('WhatsApp');
  const [contactDate, setContactDate] = useState(getTodayIsoDate());
  const [outreachStatus, setOutreachStatus] = useState<LeadOutreachStatus>('Contacted');
  const [responseReceived, setResponseReceived] = useState('');
  const [notes, setNotes] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const defaultId =
      initialLeadId && leads.some((l) => l.id === initialLeadId)
        ? initialLeadId
        : leads[0]?.id ?? '';
    setLeadId(defaultId);
    const selected = leads.find((l) => l.id === defaultId);
    setContactMethod('WhatsApp');
    setContactDate(getTodayIsoDate());
    setOutreachStatus(
      selected && selected.outreachStatus !== 'Not Contacted'
        ? selected.outreachStatus
        : 'Contacted'
    );
    setResponseReceived('');
    setNotes('');
    setNextFollowUpDate('');
    setError('');
  }, [open, initialLeadId, leads]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadId || !leads.some((l) => l.id === leadId)) {
      setError('Please select an existing business record.');
      return;
    }
    if (!contactDate) {
      setError('Please select the contact date.');
      return;
    }
    if (nextFollowUpDate && nextFollowUpDate < contactDate) {
      setError('Next follow-up date cannot be earlier than the contact date.');
      return;
    }

    const ok = onSubmit({
      leadId,
      contactMethod,
      contactDate,
      outreachStatus,
      responseReceived,
      notes,
      nextFollowUpDate: nextFollowUpDate || null,
    });

    if (!ok) {
      setError('Could not save activity. Ensure a valid business is selected.');
      return;
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-outreach-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#ececec]">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center h-10 w-10 rounded-xl bg-[#0099ff]/10 text-[#0099ff]">
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="add-outreach-modal-title"
                    className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]"
                  >
                    Add Outreach Activity
                  </h3>
                  <p className="text-[12px] text-[#575757]">
                    Record a conversation in local workspace state (no backend connected yet)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close add outreach activity modal"
                className="grid place-items-center h-8 w-8 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {leads.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
                No business leads are available in your workspace yet. Discover or add a business
                lead before recording outreach activity.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <label className="block">
                  <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                    Business Selection *
                  </span>
                  <select
                    required
                    value={leadId}
                    onChange={(e) => setLeadId(e.target.value)}
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  >
                    {leads.map((lead) => (
                      <option key={lead.id} value={lead.id}>
                        {lead.businessName} ({lead.location})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                      Contact Method *
                    </span>
                    <select
                      required
                      value={contactMethod}
                      onChange={(e) => setContactMethod(e.target.value as OutreachContactMethod)}
                      className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                    >
                      {CONTACT_METHOD_OPTIONS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                      Contact Date *
                    </span>
                    <input
                      type="date"
                      required
                      value={contactDate}
                      onChange={(e) => setContactDate(e.target.value)}
                      className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                      Outreach Status *
                    </span>
                    <select
                      required
                      value={outreachStatus}
                      onChange={(e) => setOutreachStatus(e.target.value as LeadOutreachStatus)}
                      className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                    >
                      {OUTREACH_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                      Next Follow-up Date
                    </span>
                    <input
                      type="date"
                      value={nextFollowUpDate}
                      onChange={(e) => setNextFollowUpDate(e.target.value)}
                      className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                    Response Received
                  </span>
                  <input
                    type="text"
                    value={responseReceived}
                    onChange={(e) => setResponseReceived(e.target.value)}
                    placeholder="Summary of reply or call outcome (optional)"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="block text-[12.5px] font-semibold text-[#0d0d0d] mb-1.5">
                    Notes
                  </span>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Internal conversation notes..."
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2 text-[13px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  />
                </label>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f1f5f9] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white px-5 py-2 text-[13px] font-semibold transition-colors cursor-pointer"
                  >
                    Record Activity
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
