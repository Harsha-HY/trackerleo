import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Mail,
  MapPin,
  Phone,
  StickyNote,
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
  getFactualPriorityReason,
  getNextActionForLead,
  getUnverifiedReasonText,
  isValidHttpUrl,
} from '../../utils/leadUtils';
import { StatusBadge } from './StatusBadge';

interface PriorityOpportunityCardProps {
  lead: BusinessLead;
  onViewDetails: (lead: BusinessLead) => void;
  onChangePriority: (id: string, priority: LeadPriorityLevel) => void;
  onChangeOutreachStatus: (id: string, status: LeadOutreachStatus) => void;
  onChangeWebsiteVerification: (
    id: string,
    websiteStatus: LeadWebsiteStatus,
    syncPriority?: boolean
  ) => void;
}

export function PriorityOpportunityCard({
  lead,
  onViewDetails,
  onChangePriority,
  onChangeOutreachStatus,
  onChangeWebsiteVerification,
}: PriorityOpportunityCardProps) {
  const [copiedPhone, setCopiedPhone] = useState(false);

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const factualReason = getFactualPriorityReason(lead);
  const validWebsite = isValidHttpUrl(lead.website) ? lead.website : null;
  const validMaps = isValidHttpUrl(lead.googleMapsUrl) ? lead.googleMapsUrl : null;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl border border-[#e3e3e3] bg-white p-5 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.06)] hover:border-[#0099ff]/40 hover:shadow-[0_14px_32px_-16px_rgba(0,153,255,0.16)] transition-all duration-200 flex flex-col justify-between gap-4"
    >
      <div className="space-y-4">
        {/* Top Row: Name + Badges */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#0099ff] truncate">
              {formatFieldOrFallback(lead.category)}
            </p>
            <h4 className="mt-0.5 font-display-leo text-[17px] font-semibold text-[#0d0d0d] break-words">
              {lead.businessName}
            </h4>
            <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-[#575757]">
              <MapPin className="h-3.5 w-3.5 text-[#8a8a8a] shrink-0" aria-hidden="true" />
              <span className="truncate">{formatFieldOrFallback(lead.location)}</span>
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <StatusBadge value={lead.priority} />
            <StatusBadge value={formatWebsiteVerificationLabel(lead.websiteStatus)} />
          </div>
        </div>

        {/* Factual Category Explanation */}
        <div className="rounded-xl border border-[#ececec] bg-[#f9fafb] px-3.5 py-2.5 text-[12px] text-[#404040] leading-relaxed">
          <span className="font-semibold text-[#0d0d0d]">Classification basis: </span>
          <span>{factualReason}</span>
        </div>

        {/* Category-specific Structured Details */}
        <dl className="space-y-2 text-[12.5px]">
          <div className="flex items-center justify-between gap-2">
            <dt className="flex items-center gap-1.5 text-[#64748b] shrink-0">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phone</span>
            </dt>
            <dd className="flex items-center gap-1.5 font-medium text-[#0d0d0d] text-right">
              <span>{formatFieldOrFallback(lead.phone)}</span>
              {lead.phone && (
                <button
                  type="button"
                  onClick={() => handleCopyPhone(lead.phone!)}
                  title="Copy phone number"
                  aria-label={`Copy phone number for ${lead.businessName}`}
                  className="p-1 rounded-md border border-[#e3e3e3] bg-white text-[#575757] hover:text-[#0099ff] cursor-pointer"
                >
                  {copiedPhone ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              )}
            </dd>
          </div>

          {lead.priority === 'High' && (
            <>
              <div className="flex items-start justify-between gap-2">
                <dt className="text-[#64748b] shrink-0">Address</dt>
                <dd className="text-right font-medium text-[#0d0d0d] break-words max-w-[240px]">
                  {formatFieldOrFallback(lead.address)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#64748b] shrink-0">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Discovered</span>
                </dt>
                <dd className="font-medium text-[#0d0d0d] tabular-nums">{lead.dateAdded}</dd>
              </div>
            </>
          )}

          {lead.priority === 'Medium' && (
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#64748b] shrink-0">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Existing Website</span>
              </dt>
              <dd className="text-right font-medium min-w-0">
                {validWebsite ? (
                  <a
                    href={validWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0099ff] hover:text-[#0077ff] hover:underline truncate max-w-[200px]"
                  >
                    <span className="truncate">{validWebsite}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-[#64748b]">Not available</span>
                )}
              </dd>
            </div>
          )}

          {lead.priority === 'Unverified' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#64748b] shrink-0">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email</span>
                </dt>
                <dd className="font-medium text-[#0d0d0d] truncate max-w-[210px]">
                  {formatFieldOrFallback(lead.email)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 space-y-1 text-[12px]">
                <p className="text-[#334155]">
                  <strong>Unverified reason:</strong> {getUnverifiedReasonText(lead)}
                </p>
                <p className="text-[#0077ff]">
                  <strong>Next action:</strong> {getNextActionForLead(lead)}
                </p>
              </div>
            </>
          )}

          {/* Google Maps Source Link */}
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[#64748b] shrink-0">Google Maps Source</dt>
            <dd className="text-right font-medium">
              {validMaps ? (
                <a
                  href={validMaps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0099ff] hover:text-[#0077ff] hover:underline"
                >
                  <span>Open Maps</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ) : (
                <span className="text-[#64748b]">Not available</span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      {/* Interactive Controls Footer */}
      <div className="pt-3.5 border-t border-[#f1f3f5] space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="sr-only">Change priority for {lead.businessName}</span>
            <select
              value={lead.priority}
              onChange={(e) => onChangePriority(lead.id, e.target.value as LeadPriorityLevel)}
              aria-label={`Priority for ${lead.businessName}`}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-2.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              <option value="High">Priority: High</option>
              <option value="Medium">Priority: Medium</option>
              <option value="Unverified">Priority: Unverified</option>
            </select>
          </label>

          <label className="block">
            <span className="sr-only">Change outreach status for {lead.businessName}</span>
            <select
              value={lead.outreachStatus}
              onChange={(e) =>
                onChangeOutreachStatus(lead.id, e.target.value as LeadOutreachStatus)
              }
              aria-label={`Outreach status for ${lead.businessName}`}
              className="w-full rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-2.5 py-1.5 text-[12px] font-medium text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
            >
              {OUTREACH_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Quick Verification Reclassification for Unverified or Checking */}
        {lead.priority === 'Unverified' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeWebsiteVerification(lead.id, 'No Website', true)}
              className="flex-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 transition-colors cursor-pointer"
            >
              Mark No Website → High
            </button>
            <button
              type="button"
              onClick={() => onChangeWebsiteVerification(lead.id, 'Has Website', true)}
              className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 transition-colors cursor-pointer"
            >
              Mark Has Website → Medium
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(lead)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#575757] hover:text-[#0099ff] cursor-pointer"
          >
            <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lead.notes ? 'Edit Notes' : 'Add Notes'}</span>
          </button>

          <button
            type="button"
            onClick={() => onViewDetails(lead)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[12px] font-semibold px-3.5 py-1.5 transition-colors cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Details</span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}
