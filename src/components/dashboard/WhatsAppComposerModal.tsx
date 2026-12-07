import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Info, MessageSquare, X } from 'lucide-react';
import { usePlatformSettings } from '../../context/SettingsContext';
import { BusinessLead } from '../../types/lead';
import { buildWhatsAppUrl, getValidWhatsAppDigits } from '../../utils/leadUtils';

interface WhatsAppComposerModalProps {
  lead: BusinessLead | null;
  onClose: () => void;
}

function formatOutreachTemplate(template: string, businessName: string): string {
  return template.replace(/\{\{\s*businessName\s*\}\}/gi, businessName);
}

export function WhatsAppComposerModal({ lead, onClose }: WhatsAppComposerModalProps) {
  const { settings } = usePlatformSettings();
  const defaultTemplate = settings.leadManagement.defaultOutreachMessage;
  const [message, setMessage] = useState(() =>
    lead ? formatOutreachTemplate(defaultTemplate, lead.businessName) : defaultTemplate
  );

  useEffect(() => {
    if (lead) {
      setMessage(formatOutreachTemplate(defaultTemplate, lead.businessName));
    }
  }, [lead, defaultTemplate]);

  useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lead, onClose]);

  const phoneDigits = getValidWhatsAppDigits(lead?.phone);
  const whatsappUrl =
    phoneDigits && message.trim() ? buildWhatsAppUrl(phoneDigits, message.trim()) : null;

  return (
    <AnimatePresence>
      {lead && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whatsapp-modal-title"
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
            className="relative z-10 w-full max-w-[520px] rounded-3xl border border-[#e3e3e3] bg-white p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="whatsapp-modal-title"
                    className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]"
                  >
                    Prepare WhatsApp Message
                  </h3>
                  <p className="text-[12.5px] text-[#575757]">
                    {lead.businessName} &bull; {lead.phone ?? 'No phone number'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close WhatsApp composer"
                className="grid place-items-center h-8 w-8 rounded-full bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#0d0d0d] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!phoneDigits ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
                WhatsApp cannot be opened because this business does not have a valid phone number
                on record.
              </div>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="whatsapp-message-editor"
                      className="text-[12.5px] font-semibold text-[#0d0d0d]"
                    >
                      Editable Message Draft
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setMessage(
                          lead
                            ? formatOutreachTemplate(defaultTemplate, lead.businessName)
                            : defaultTemplate
                        )
                      }
                      className="text-[11.5px] font-medium text-[#0099ff] hover:text-[#0077ff] cursor-pointer"
                    >
                      Reset default
                    </button>
                  </div>
                  <textarea
                    id="whatsapp-message-editor"
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-2xl border border-[#e3e3e3] bg-[#f9fafb] px-3.5 py-3 text-[13px] text-[#0d0d0d] leading-relaxed focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-[#e3e3e3] bg-[#f8fafc] px-3.5 py-2.5 text-[12px] text-[#575757]">
                  <Info className="h-4 w-4 text-[#0099ff] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Clicking below opens WhatsApp in a new tab with this prefilled draft. Messages
                    are not sent automatically, and delivery or read status is not tracked.
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full border border-[#e3e3e3] px-4 py-2 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f1f5f9] cursor-pointer"
                  >
                    Cancel
                  </button>

                  {whatsappUrl ? (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={onClose}
                      className="inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold px-5 py-2 transition-colors"
                    >
                      <span>Open WhatsApp</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-2 rounded-full bg-[#e5e7eb] text-[#6b7280] text-[13px] font-semibold px-5 py-2 cursor-not-allowed"
                    >
                      Enter a message to open WhatsApp
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
