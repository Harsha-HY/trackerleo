import { motion } from 'framer-motion';
import { ArrowRight, Play, Sparkles } from 'lucide-react';
import { Hero3DGlobeScene } from './Hero3DGlobeScene';

export function HeroSection() {
  return (
    <section id="home" className="relative pt-24 pb-8 px-3 sm:px-5 bg-[#f1f1f1]">
      <div className="relative mx-auto max-w-[1360px] overflow-hidden rounded-[32px] sm:rounded-[40px] bg-[#0d0d0d] text-white border border-white/10 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.55)]">
        {/* Subtle dot-grid and atmospheric radial lights */}
        <div aria-hidden="true" className="absolute inset-0 bg-dot-grid-dark opacity-70" />
        <div
          aria-hidden="true"
          className="absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full bg-[#0099ff]/18 blur-[120px] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-36 right-0 h-[520px] w-[520px] rounded-full bg-[#0077ff]/15 blur-[130px] pointer-events-none"
        />

        <div className="relative z-10 mx-auto max-w-[1240px] px-6 sm:px-10 lg:px-14 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 space-y-7">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] backdrop-blur-md px-3.5 py-1.5 text-[12px] font-medium tracking-wide text-white/90"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                <span>Powered by AI &bull; Built by LeoAxis</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08 }}
                className="font-display-leo text-[38px] sm:text-[50px] lg:text-[56px] font-semibold leading-[1.04] tracking-[-0.025em] text-white"
              >
                Find Better Business Leads.{' '}
                <span className="font-serif-accent text-[#0099ff] text-[1.08em] font-normal">
                  Faster. Smarter.
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.16 }}
                className="max-w-[540px] text-[16px] sm:text-[18px] leading-[1.65] text-white/75"
              >
                Discover local businesses, identify website opportunities, organise prospects and
                manage outreach — all from one intelligent workspace.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.24 }}
                className="flex flex-wrap items-center gap-3.5 pt-1"
              >
                <a
                  href="#features"
                  className="group inline-flex items-center gap-3 rounded-full bg-[#0099ff] hover:bg-[#0077ff] text-white text-[15px] font-semibold pl-6 pr-2 py-2 transition-all duration-300 shadow-[0_14px_34px_-10px_rgba(0,153,255,0.65)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
                >
                  <span>Explore the Platform</span>
                  <span className="grid place-items-center h-9 w-9 rounded-full bg-white text-[#0099ff] transition-transform duration-300 group-hover:translate-x-0.5">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </a>

                <a
                  href="#how-it-works"
                  className="group inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/[0.07] hover:bg-white/[0.13] backdrop-blur-md text-white text-[15px] font-semibold pl-6 pr-2 py-2 transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>See How It Works</span>
                  <span className="grid place-items-center h-9 w-9 rounded-full bg-white/15 text-white transition-transform duration-300 group-hover:scale-105">
                    <Play className="h-3.5 w-3.5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </a>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.34 }}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-white/10 text-[13px] text-white/55"
              >
                <span>Natural-language search</span>
                <span className="h-1 w-1 rounded-full bg-[#0099ff]" aria-hidden="true" />
                <span>Website status signals</span>
                <span className="h-1 w-1 rounded-full bg-[#0099ff]" aria-hidden="true" />
                <span>Structured WhatsApp outreach</span>
              </motion.div>
            </div>

            {/* Right 3D Business Intelligence Globe Scene */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="lg:col-span-6"
            >
              <Hero3DGlobeScene />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
