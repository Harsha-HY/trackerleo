import { motion } from 'framer-motion';
import { Cpu, Layers, LineChart, Search } from 'lucide-react';
import { WORKFLOW_STEPS } from '../data/platformData';

const STEP_ICONS = [Search, Cpu, Layers, LineChart];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="relative py-20 sm:py-28 px-4 sm:px-6 bg-white border-y border-[#e3e3e3]">
      <div className="mx-auto max-w-[1240px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className="text-center max-w-[760px] mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#0099ff] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
            <span className="text-[#0d0d0d]">How It Works</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
          </div>
          <h2 className="font-display-leo text-[32px] sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0d0d0d]">
            From Plain-Text Query to{' '}
            <span className="font-serif-accent text-[#0099ff] text-[1.12em]">
              Qualified Pipeline
            </span>
          </h2>
          <p className="mt-4 text-[16px] sm:text-[17px] text-[#575757]">
            Four structured stages turn local business discovery into an organised outreach workflow.
          </p>
        </motion.div>

        <div className="relative">
          {/* Desktop Animated Connecting Beam */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-[46px] left-[10%] right-[10%] h-[2px] bg-[#e3e3e3] overflow-hidden"
          >
            <motion.div
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full bg-gradient-to-r from-[#0099ff] via-sky-400 to-[#0077ff]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 relative">
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = STEP_ICONS[index];
              return (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className="relative flex flex-col rounded-[26px] border border-[#e3e3e3] bg-[#f9fafb] p-6 sm:p-7 hover:bg-white hover:border-[#0099ff]/40 hover:shadow-[0_20px_45px_-20px_rgba(0,153,255,0.2)] transition-all duration-300"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="relative z-10 grid place-items-center h-12 w-12 rounded-2xl bg-[#0d0d0d] text-white shadow-md">
                      <Icon className="h-5 w-5 text-[#0099ff]" aria-hidden="true" />
                    </div>
                    <span className="font-display-leo text-[28px] font-bold tracking-tight text-[#d4d4d8]">
                      {step.number}
                    </span>
                  </div>

                  <h3 className="font-display-leo text-[19px] font-semibold text-[#0d0d0d] leading-snug">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#575757] flex-1">
                    {step.description}
                  </p>

                  <div className="mt-5 pt-4 border-t border-[#e3e3e3]">
                    <span className="inline-block rounded-lg bg-white border border-[#e3e3e3] px-2.5 py-1 text-[12px] font-medium text-[#0d0d0d]">
                      {step.sample}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
