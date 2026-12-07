import { motion } from 'framer-motion';
import { ArrowRight, Globe, Mail } from 'lucide-react';
import leoaxisLogo from '../assets/leoaxis-logo.webp';

interface FinalCtaAndFooterProps {
  onGetStarted: () => void;
}

export function FinalCtaAndFooter({ onGetStarted }: FinalCtaAndFooterProps) {
  return (
    <div className="bg-[#f1f1f1] pt-14 pb-8 px-3 sm:px-5">
      {/* Final CTA Card */}
      <section className="mx-auto max-w-[1240px]">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="relative overflow-hidden rounded-[32px] sm:rounded-[40px] bg-[#0d0d0d] text-white border border-white/10 px-6 sm:px-14 py-14 sm:py-20 text-center shadow-[0_30px_80px_-24px_rgba(0,0,0,0.55)]"
        >
          <div aria-hidden="true" className="absolute inset-0 bg-dot-grid-dark opacity-60" />
          <div
            aria-hidden="true"
            className="absolute left-1/2 -top-24 -translate-x-1/2 h-[360px] w-[560px] rounded-full bg-[#0099ff]/22 blur-[120px] pointer-events-none"
          />

          <div className="relative z-10 max-w-[720px] mx-auto space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-[12px] font-medium text-[#7dd3fc]">
              LeoAxis Smart Lead Generation
            </span>

            <h2 className="font-display-leo text-[32px] sm:text-[48px] font-semibold leading-[1.06] tracking-[-0.025em] text-white">
              Ready to Find Your Next{' '}
              <span className="font-serif-accent text-[#0099ff] text-[1.12em]">
                Business Opportunity?
              </span>
            </h2>

            <p className="text-[16px] sm:text-[18px] text-white/75 leading-relaxed max-w-[580px] mx-auto">
              Bring your business discovery and lead management workflow into one intelligent
              workspace.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="group inline-flex items-center gap-3 rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white text-[15px] font-semibold pl-7 pr-2 py-2 transition-all duration-300 shadow-[0_16px_38px_-10px_rgba(0,153,255,0.7)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
              >
                <span>Get Started</span>
                <span className="grid place-items-center h-10 w-10 rounded-full bg-white text-[#0099ff] transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="mx-auto max-w-[1240px] mt-8 rounded-[30px] bg-white border border-[#e3e3e3] px-6 sm:px-10 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start pb-8 border-b border-[#e3e3e3]">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-4">
            <a href="#home" className="inline-flex items-center gap-3">
              <img
                src={leoaxisLogo}
                alt="LeoAxis logo"
                className="h-9 w-9 rounded-xl object-contain"
                width={36}
                height={36}
              />
              <div>
                <p className="font-display-leo text-[18px] font-bold uppercase tracking-[0.02em] text-[#0d0d0d]">
                  LeoAxis Technologies
                </p>
                <p className="text-[12px] text-[#575757]">Smart Lead Generation Platform</p>
              </div>
            </a>

            <p className="text-[14px] text-[#575757] max-w-[360px] leading-relaxed">
              An AI-assisted business lead discovery and outreach workspace by LeoAxis Technologies
              Pvt. Ltd., Hyderabad.
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#a3a3a3] mb-3.5">
              Navigation
            </h3>
            <ul className="space-y-2.5 text-[14px] font-medium text-[#0d0d0d]">
              <li>
                <a href="#home" className="hover:text-[#0099ff] transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#0099ff] transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#0099ff] transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-[#0099ff] transition-colors">
                  About LeoAxis
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="md:col-span-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#a3a3a3] mb-3.5">
              Connect
            </h3>
            <ul className="space-y-3 text-[14px] text-[#0d0d0d]">
              <li>
                <a
                  href="https://www.leoaxis.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-[#0099ff] transition-colors"
                >
                  <Globe className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
                  <span>https://www.leoaxis.com/</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:info@leoaxis.com"
                  className="inline-flex items-center gap-2.5 hover:text-[#0099ff] transition-colors"
                >
                  <Mail className="h-4 w-4 text-[#0099ff]" aria-hidden="true" />
                  <span>info@leoaxis.com</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#575757]">
          <span>&copy; {new Date().getFullYear()} LeoAxis Technologies Pvt. Ltd.</span>
          <span>Powered by AI &bull; Built by LeoAxis</span>
        </div>
      </footer>
    </div>
  );
}
