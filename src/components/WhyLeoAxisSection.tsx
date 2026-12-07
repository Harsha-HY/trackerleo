import { motion } from 'framer-motion';
import { Building2, Code2, ExternalLink, Layers, ShieldCheck, Smartphone } from 'lucide-react';
import { LEOAXIS_FACTS } from '../data/platformData';

export function WhyLeoAxisSection() {
  return (
    <section id="about" className="relative py-20 sm:py-28 px-4 sm:px-6 bg-white border-t border-[#e3e3e3]">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Story Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-5 space-y-6"
          >
            <div className="inline-flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#0099ff]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
              <span className="text-[#0d0d0d]">Why LeoAxis</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
            </div>

            <h2 className="font-display-leo text-[32px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0d0d0d]">
              Built by an Engineering Team with{' '}
              <span className="font-serif-accent text-[#0099ff] text-[1.12em]">
                Proven Delivery
              </span>
            </h2>

            <p className="text-[16px] leading-relaxed text-[#575757]">
              LeoAxis Technologies Pvt. Ltd. is a DPIIT-recognized startup founded in 2020 in
              Hyderabad. Our team designs and builds business websites, e-commerce platforms,
              Android &amp; iOS mobile apps, and custom software across multiple sectors in India
              and Ireland.
            </p>

            {/* Authentic Ecosystem Badges */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              {['DPIIT Recognized Startup', 'NVIDIA Inception Member', 'AWS Activate Member'].map(
                (badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#e3e3e3] bg-[#f7f8fa] px-3.5 py-1.5 text-[12px] font-medium text-[#0d0d0d]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                    {badge}
                  </span>
                )
              )}
            </div>

            <div className="pt-2">
              <a
                href="https://www.leoaxis.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#0099ff] hover:text-[#0077ff] transition-colors"
              >
                <span>Visit LeoAxis Technologies</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </motion.div>

          {/* Right Facts + GovTech & Software Grid */}
          <div className="lg:col-span-7 space-y-5">
            {/* 4 Key Company Facts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {LEOAXIS_FACTS.map((fact, idx) => (
                <motion.div
                  key={fact.label}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                  className="rounded-[24px] border border-[#e3e3e3] bg-[#f9fafb] p-6 hover:bg-white hover:border-[#0099ff]/35 transition-all duration-300"
                >
                  <p className="font-display-leo text-[32px] font-bold tracking-tight text-[#0d0d0d]">
                    {fact.value}
                  </p>
                  <p className="mt-1 text-[14px] font-semibold text-[#0099ff]">{fact.label}</p>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#575757]">{fact.detail}</p>
                </motion.div>
              ))}
            </div>

            {/* Authentic Project & Capability Highlights */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="rounded-[26px] border border-[#e3e3e3] bg-[#0d0d0d] text-white p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0099ff]">
                  Selected Production &amp; GovTech Experience
                </span>
                <span className="text-[12px] text-white/55">Websites &bull; Apps &bull; Custom Portals</span>
              </div>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid place-items-center h-9 w-9 rounded-xl bg-[#0099ff]/15 text-[#0099ff]">
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display-leo text-[16px] font-semibold text-white">
                        TASK Mobile App
                      </h3>
                      <p className="text-[11px] text-white/55">Government of Telangana</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">
                    Official mobile skilling platform built for TASK (Telangana Academy for Skill
                    and Knowledge, Dept. of ITE&amp;C), connecting students across all 33 districts
                    of Telangana.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid place-items-center h-9 w-9 rounded-xl bg-[#0099ff]/15 text-[#0099ff]">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-display-leo text-[16px] font-semibold text-white">
                        Awarding Body DETTG Portal
                      </h3>
                      <p className="text-[11px] text-white/55">Institutional Portal</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">
                    Institutional accreditation and attendance portal engineered to NCVET, DGT and
                    State Government specifications.
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-white/65">
                <span className="inline-flex items-center gap-1.5">
                  <Code2 className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                  Business Websites &amp; E-commerce
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                  Android &amp; iOS Mobile Apps
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[#0099ff]" aria-hidden="true" />
                  Custom Software &amp; Dashboards
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
