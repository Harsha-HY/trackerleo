import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Mail, X } from 'lucide-react';
import leoaxisLogo from '../assets/leoaxis-logo.webp';

interface GetStartedModalProps {
  open: boolean;
  onClose: () => void;
}

export function GetStartedModal({ open, onClose }: GetStartedModalProps) {
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [searchGoal, setSearchGoal] = useState('');
  const [submitted, setSubmitted] = useState(false);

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
    setSubmitted(true);
  };

  const mailtoHref = `mailto:info@leoaxis.com?subject=${encodeURIComponent(
    'LeoAxis Smart Lead Generation — Early Access Inquiry'
  )}&body=${encodeURIComponent(
    `Name: ${name || '-'}\nBusiness: ${business || '-'}\nTarget Lead Search: ${
      searchGoal || '-'
    }`
  )}`;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="get-started-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-[480px] rounded-[28px] bg-white border border-[#e3e3e3] p-6 sm:p-8 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={leoaxisLogo}
                  alt="LeoAxis logo"
                  className="h-8 w-8 rounded-lg object-contain"
                  width={32}
                  height={32}
                />
                <div>
                  <h3
                    id="get-started-title"
                    className="font-display-leo text-[20px] font-semibold text-[#0d0d0d]"
                  >
                    Get Started with LeoAxis
                  </h3>
                  <p className="text-[12px] text-[#575757]">
                    Request a platform walkthrough with our team
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="grid place-items-center h-9 w-9 rounded-full bg-[#f1f1f1] hover:bg-[#e3e3e3] text-[#0d0d0d] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="mt-6 rounded-2xl bg-[#f7f8fa] border border-[#e3e3e3] p-5 space-y-4 text-center">
                <div className="mx-auto grid place-items-center h-11 w-11 rounded-full bg-[#0099ff]/10 text-[#0099ff]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-display-leo text-[18px] font-semibold text-[#0d0d0d]">
                    Inquiry Ready to Send
                  </p>
                  <p className="mt-1 text-[13.5px] text-[#575757]">
                    Click below to open your email client addressed to{' '}
                    <span className="font-medium text-[#0d0d0d]">info@leoaxis.com</span> with your
                    details pre-filled.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <a
                    href={mailtoHref}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white text-[14px] font-semibold px-5 py-2.5 transition-colors"
                  >
                    <Mail className="h-4 w-4" />
                    <span>Email info@leoaxis.com</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="rounded-full border border-[#e3e3e3] px-4 py-2.5 text-[13px] font-medium text-[#0d0d0d] hover:bg-[#f1f1f1] cursor-pointer"
                  >
                    Edit Details
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-[13px] font-medium text-[#0d0d0d] mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f9fafb] px-3.5 py-2.5 text-[14px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#0d0d0d] mb-1.5">
                    Company or Agency
                  </label>
                  <input
                    type="text"
                    value={business}
                    onChange={(e) => setBusiness(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f9fafb] px-3.5 py-2.5 text-[14px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#0d0d0d] mb-1.5">
                    What leads do you want to discover?
                  </label>
                  <input
                    type="text"
                    value={searchGoal}
                    onChange={(e) => setSearchGoal(e.target.value)}
                    placeholder="e.g. Find 100 salons in Mysuru"
                    className="w-full rounded-xl border border-[#e3e3e3] bg-[#f9fafb] px-3.5 py-2.5 text-[14px] text-[#0d0d0d] focus:border-[#0099ff] focus:bg-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[14px] font-semibold px-6 py-3 transition-colors cursor-pointer"
                >
                  <span>Prepare Walkthrough Request</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
