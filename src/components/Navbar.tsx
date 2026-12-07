import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import leoaxisLogo from '../assets/leoaxis-logo.webp';

interface NavbarProps {
  onGetStarted: () => void;
  onOpenDashboard: () => void;
}

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Preview', href: '#preview' },
  { label: 'About LeoAxis', href: '#about' },
];

export function Navbar({ onGetStarted, onOpenDashboard }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 z-50 px-4 sm:px-6 transition-all duration-300 ${
        scrolled ? 'top-3' : 'top-5'
      }`}
    >
      <div
        className={`mx-auto max-w-[1240px] rounded-full border transition-all duration-300 backdrop-blur-xl ${
          scrolled
            ? 'bg-white/92 border-[#e3e3e3] shadow-[0_14px_40px_-14px_rgba(0,0,0,0.22)]'
            : 'bg-white/85 border-white/80 shadow-[0_8px_32px_-12px_rgba(0,0,0,0.18)]'
        }`}
      >
        <div className="flex items-center justify-between gap-4 py-2 pl-4 pr-2 sm:pl-5">
          <a
            href="#home"
            className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0099ff] rounded-full"
            aria-label="LeoAxis Smart Lead Generation Home"
          >
            <img
              src={leoaxisLogo}
              alt="LeoAxis logo"
              className="h-8 w-8 rounded-lg object-contain"
              width={32}
              height={32}
            />
            <div className="flex items-baseline gap-1.5">
              <span className="font-display-leo text-[17px] font-bold tracking-[0.02em] uppercase text-[#0d0d0d]">
                LeoAxis
              </span>
              <span className="hidden sm:inline-block text-[11px] font-medium tracking-wide text-[#0099ff] bg-[#0099ff]/10 px-2 py-0.5 rounded-full">
                Lead AI
              </span>
            </div>
          </a>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-4 py-2 rounded-full text-[14px] font-medium text-[#575757] hover:text-[#0d0d0d] hover:bg-[#f1f1f1] transition-colors focus-visible:outline-2 focus-visible:outline-[#0099ff]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hidden sm:inline-flex items-center rounded-full border border-[#e3e3e3] bg-[#f7f8fa] hover:bg-[#e9edf2] text-[#0d0d0d] text-[13.5px] font-semibold px-4 py-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={onGetStarted}
              className="group hidden sm:inline-flex items-center gap-3 rounded-full bg-[#0d0d0d] hover:bg-[#0099ff] text-white text-[14px] font-semibold pl-5 pr-1.5 py-1.5 transition-colors duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
            >
              <span>Get Started</span>
              <span className="grid place-items-center h-8 w-8 rounded-full bg-white text-[#0d0d0d] transition-transform duration-300 group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden grid place-items-center h-10 w-10 rounded-full bg-[#f1f1f1] text-[#0d0d0d] hover:bg-[#e3e3e3] transition-colors cursor-pointer"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden mx-auto mt-2 max-w-[1240px] rounded-3xl border border-[#e3e3e3] bg-white/95 backdrop-blur-xl p-4 shadow-2xl"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-3 rounded-2xl text-[15px] font-medium text-[#0d0d0d] hover:bg-[#f1f1f1] transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenDashboard();
                }}
                className="mt-2 flex items-center justify-center rounded-full border border-[#e3e3e3] bg-[#f7f8fa] text-[#0d0d0d] text-[14px] font-semibold px-5 py-2.5 cursor-pointer"
              >
                <span>Open Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onGetStarted();
                }}
                className="mt-1 flex items-center justify-between rounded-full bg-[#0099ff] text-white text-[15px] font-semibold pl-5 pr-2 py-2 cursor-pointer"
              >
                <span>Get Started</span>
                <span className="grid place-items-center h-9 w-9 rounded-full bg-white text-[#0099ff]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
