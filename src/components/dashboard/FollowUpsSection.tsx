import { useMemo, useState } from 'react';
import { Calendar, CalendarClock, CheckCircle2, Plus, XCircle } from 'lucide-react';
import { NewFollowUpInput } from '../../context/LeadsContext';
import { BusinessLead, FollowUpBucket, FollowUpItem } from '../../types/lead';
import { classifyFollowUpBucket, formatFieldOrFallback, getTodayIsoDate } from '../../utils/leadUtils';
import { StatusBadge } from './StatusBadge';

interface FollowUpsSectionProps {
  leads: BusinessLead[];
  followUps: FollowUpItem[];
  onScheduleFollowUp: (input: NewFollowUpInput) => boolean;
  onRescheduleFollowUp: (id: string, newDate: string) => void;
  onCompleteFollowUp: (id: string) => void;
  onCancelFollowUp: (id: string) => void;
}

const BUCKETS: FollowUpBucket[] = ['Due Today', 'Upcoming', 'Overdue', 'Completed'];

export function FollowUpsSection({
  leads,
  followUps,
  onScheduleFollowUp,
  onRescheduleFollowUp,
  onCompleteFollowUp,
  onCancelFollowUp,
}: FollowUpsSectionProps) {
  const [activeBucket, setActiveBucket] = useState<FollowUpBucket>('Due Today');
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [formLeadId, setFormLeadId] = useState('');
  const [formDate, setFormDate] = useState(getTodayIsoDate());
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');

  const todayIso = getTodayIsoDate();

  const bucketed = useMemo(() => {
    const map: Record<FollowUpBucket, FollowUpItem[]> = {
      'Due Today': [],
      Upcoming: [],
      Overdue: [],
      Completed: [],
    };
    followUps.forEach((item) => {
      const bucket = classifyFollowUpBucket(item, todayIso);
      if (bucket !== 'Cancelled') {
        map[bucket].push(item);
      }
    });
    return map;
  }, [followUps, todayIso]);

  const leadById = useMemo(() => {
    const map = new Map<string, BusinessLead>();
    leads.forEach((l) => map.set(l.id, l));
    return map;
  }, [leads]);

  const handleOpenForm = () => {
    setFormLeadId(leads[0]?.id ?? '');
    setFormDate(getTodayIsoDate());
    setFormNotes('');
    setFormError('');
    setShowScheduleForm((prev) => !prev);
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formLeadId || !leadById.has(formLeadId)) {
      setFormError('Please select a valid business record.');
      return;
    }
    if (!formDate) {
      setFormError('Please pick a follow-up date.');
      return;
    }
    const ok = onScheduleFollowUp({
      leadId: formLeadId,
      followUpDate: formDate,
      notes: formNotes,
    });
    if (ok) {
      setShowScheduleForm(false);
      setFormNotes('');
      setFormError('');
    }
  };

  const currentItems = bucketed[activeBucket];

  return (
    <section className="rounded-2xl border border-[#e3e3e3] bg-white p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display-leo text-[17px] font-semibold text-[#0d0d0d]">
            Follow-ups Management
          </h3>
          <p className="text-[12.5px] text-[#575757]">
            Track due, upcoming, overdue and completed follow-ups scheduled by your team
          </p>
        </div>

        <button
          type="button"
          disabled={leads.length === 0}
          title={
            leads.length === 0
              ? 'Add or discover a business lead before scheduling a follow-up'
              : 'Schedule a follow-up'
          }
          onClick={handleOpenForm}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold transition-colors ${
            leads.length > 0
              ? 'bg-[#0d0d0d] hover:bg-[#0099ff] text-white cursor-pointer'
              : 'bg-[#e5e7eb] text-[#6b7280] cursor-not-allowed'
          }`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Schedule Follow-up</span>
        </button>
      </div>

      {/* Inline Schedule Form */}
      {showScheduleForm && leads.length > 0 && (
        <form
          onSubmit={handleScheduleSubmit}
          className="rounded-2xl border border-[#e3e3e3] bg-[#f8fafc] p-4 space-y-3"
        >
          {formError && (
            <p role="alert" className="text-[12px] font-medium text-rose-600">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[11.5px] font-semibold text-[#0d0d0d] mb-1">
                Business *
              </span>
              <select
                required
                value={formLeadId}
                onChange={(e) => setFormLeadId(e.target.value)}
                className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[12.5px] text-[#0d0d0d]"
              >
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.businessName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11.5px] font-semibold text-[#0d0d0d] mb-1">
                Follow-up Date *
              </span>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[12.5px] text-[#0d0d0d]"
              />
            </label>
            <label className="block">
              <span className="block text-[11.5px] font-semibold text-[#0d0d0d] mb-1">
                Notes
              </span>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Reminder note (optional)"
                className="w-full rounded-xl border border-[#e3e3e3] bg-white px-3 py-2 text-[12.5px] text-[#0d0d0d]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowScheduleForm(false)}
              className="rounded-full border border-[#e3e3e3] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white px-4 py-1.5 text-[12px] font-semibold cursor-pointer"
            >
              Save Follow-up
            </button>
          </div>
        </form>
      )}

      {/* Bucket Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b border-[#ececec] pb-3"
        role="tablist"
        aria-label="Follow-up status categories"
      >
        {BUCKETS.map((bucket) => {
          const isSelected = activeBucket === bucket;
          const count = bucketed[bucket].length;
          return (
            <button
              key={bucket}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveBucket(bucket)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#0d0d0d] text-white'
                  : 'bg-[#f4f6f8] text-[#575757] hover:bg-[#e8edf3] hover:text-[#0d0d0d]'
              }`}
            >
              <span>{bucket}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[11px] tabular-nums ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-white text-[#0d0d0d]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Items List */}
      {currentItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d4d4d8] bg-[#fafbfc] px-4 py-10 text-center">
          <CalendarClock className="mx-auto mb-2.5 h-6 w-6 text-[#94a3b8]" aria-hidden="true" />
          <p className="text-[13.5px] font-semibold text-[#0d0d0d]">
            No {activeBucket.toLowerCase()} follow-ups
          </p>
          <p className="mt-1 text-[12px] text-[#64748b]">
            Schedule a follow-up manually when needed — none are generated automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {currentItems.map((item) => {
            const lead = leadById.get(item.leadId);
            const isRescheduling = rescheduleId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#e3e3e3] bg-[#fafbfc] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[14px] text-[#0d0d0d]">
                      {lead?.businessName ?? 'Unknown Business'}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#575757]">
                      <Calendar className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                      <span className="tabular-nums">{item.followUpDate}</span>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge value={activeBucket} />
                    {lead && <StatusBadge value={lead.outreachStatus} />}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-2 text-[12px] pt-2 border-t border-[#e5e7eb]">
                  <div>
                    <dt className="text-[#64748b]">Contact Person</dt>
                    <dd className="font-medium text-[#0d0d0d]">
                      {formatFieldOrFallback(item.contactPerson ?? lead?.contactPerson)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748b]">Assigned Employee</dt>
                    <dd className="font-medium text-[#0d0d0d]">
                      {formatFieldOrFallback(item.assignedEmployee ?? lead?.assignedEmployee)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[#64748b]">Notes</dt>
                    <dd className="font-medium text-[#0d0d0d]">
                      {formatFieldOrFallback(item.notes)}
                    </dd>
                  </div>
                </dl>

                {isRescheduling ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (rescheduleDate) {
                          onRescheduleFollowUp(item.id, rescheduleDate);
                          setRescheduleId(null);
                        }
                      }}
                      className="rounded-lg bg-[#0099ff] text-white px-3 py-1 text-[11.5px] font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setRescheduleId(null)}
                      className="rounded-lg border border-[#e3e3e3] bg-white px-2.5 py-1 text-[11.5px] text-[#575757] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  activeBucket !== 'Completed' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleId(item.id);
                          setRescheduleDate(item.followUpDate);
                        }}
                        className="rounded-lg border border-[#e3e3e3] bg-white hover:bg-[#f1f5f9] px-2.5 py-1 text-[11.5px] font-medium text-[#0d0d0d] cursor-pointer"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => onCompleteFollowUp(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Mark Completed</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCancelFollowUp(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 text-[11.5px] font-semibold text-rose-700 cursor-pointer"
                      >
                        <XCircle className="h-3 w-3" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
