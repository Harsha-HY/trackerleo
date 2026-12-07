import { motion } from 'framer-motion';
import {
  BarChart3,
  CheckCircle2,
  Database,
  Globe,
  MessageSquareText,
  Search,
  Sparkles,
} from 'lucide-react';

export function FeaturesSection() {
  return (
    <section id="features" className="relative py-20 sm:py-28 px-4 sm:px-6 bg-[#f1f1f1]">
      <div className="mx-auto max-w-[1240px]">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className="text-center max-w-[780px] mx-auto mb-14 sm:mb-16"
        >
          <div className="inline-flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#0099ff] mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
            <span className="text-[#0d0d0d]">Platform Overview &bull; Planned Capabilities</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#0099ff]" aria-hidden="true" />
          </div>
          <h2 className="font-display-leo text-[32px] sm:text-[46px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0d0d0d]">
            Everything You Need to{' '}
            <span className="font-serif-accent text-[#0099ff] text-[1.12em]">
              Discover and Manage
            </span>{' '}
            Leads
          </h2>
          <p className="mt-4 text-[16px] sm:text-[17px] text-[#575757] leading-relaxed">
            Designed as an end-to-end workspace — from natural-language business search to
            website opportunity signals and structured outreach tracking.
          </p>
        </motion.div>

        {/* Bento Grid: 2 Spotlight Cards + 3 Pillar Cards */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {/* Card 1: AI Business Search (3 cols) */}
          <motion.article
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            whileHover={{ y: -4 }}
            className="md:col-span-3 group relative overflow-hidden rounded-[28px] bg-white border border-[#e3e3e3] p-7 sm:p-8 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.08)] hover:shadow-[0_24px_55px_-18px_rgba(0,153,255,0.18)] hover:border-[#0099ff]/40 transition-all duration-300"
          >
            <div className="flex items-center justify-between">
              <div className="grid place-items-center h-12 w-12 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
                <Search className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#f1f1f1] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#575757]">
                01 &bull; AI Search
              </span>
            </div>

            <h3 className="mt-6 font-display-leo text-[22px] font-semibold text-[#0d0d0d]">
              AI Business Search
            </h3>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#575757]">
              Search using natural-language instructions instead of complex directory filters.
              Describe the industry, city and target volume in plain English.
            </p>

            {/* Illustrative Prompt UI */}
            <div className="mt-6 rounded-2xl bg-[#0d0d0d] p-4 text-white border border-white/10">
              <div className="flex items-center justify-between text-[11px] text-white/50 mb-2">
                <span className="flex items-center gap-1.5 text-[#7dd3fc]">
                  <Sparkles className="h-3 w-3 text-[#0099ff]" aria-hidden="true" />
                  Example prompt
                </span>
                <span>Natural language</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5">
                <span className="text-[13px] sm:text-[14px] font-medium text-white">
                  “Find 100 salons in Mysuru”
                </span>
                <span className="shrink-0 rounded-lg bg-[#0099ff] px-2.5 py-1 text-[11px] font-semibold text-white">
                  Parse
                </span>
              </div>
            </div>
          </motion.article>

          {/* Card 2: Smart Lead Discovery (3 cols) */}
          <motion.article
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            whileHover={{ y: -4 }}
            className="md:col-span-3 group relative overflow-hidden rounded-[28px] bg-white border border-[#e3e3e3] p-7 sm:p-8 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.08)] hover:shadow-[0_24px_55px_-18px_rgba(0,153,255,0.18)] hover:border-[#0099ff]/40 transition-all duration-300"
          >
            <div className="flex items-center justify-between">
              <div className="grid place-items-center h-12 w-12 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
                <Database className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#f1f1f1] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#575757]">
                02 &bull; Lead Profiles
              </span>
            </div>

            <h3 className="mt-6 font-display-leo text-[22px] font-semibold text-[#0d0d0d]">
              Smart Lead Discovery
            </h3>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#575757]">
              Discover businesses and organise available business information — category,
              locality, contact cues and status — into clean, searchable prospect records.
            </p>

            {/* Structured Profile Schema */}
            <div className="mt-6 rounded-2xl bg-[#f7f8fa] border border-[#e3e3e3] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#0d0d0d]">Structured Business Profile</span>
                <span className="text-[#575757]">Category &bull; Location</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3e3e3] px-2.5 py-1 text-[11px] font-medium text-[#0d0d0d]">
                  <CheckCircle2 className="h-3 w-3 text-[#0099ff]" aria-hidden="true" />
                  Locality indexed
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3e3e3] px-2.5 py-1 text-[11px] font-medium text-[#0d0d0d]">
                  <CheckCircle2 className="h-3 w-3 text-[#0099ff]" aria-hidden="true" />
                  Category tagged
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3e3e3] px-2.5 py-1 text-[11px] font-medium text-[#0d0d0d]">
                  <CheckCircle2 className="h-3 w-3 text-[#0099ff]" aria-hidden="true" />
                  Outreach ready
                </span>
              </div>
            </div>
          </motion.article>

          {/* Card 3: Website Opportunity Detection (2 cols) */}
          <motion.article
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            whileHover={{ y: -4 }}
            className="md:col-span-2 group rounded-[28px] bg-white border border-[#e3e3e3] p-7 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.08)] hover:shadow-[0_24px_55px_-18px_rgba(0,153,255,0.18)] hover:border-[#0099ff]/40 transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="grid place-items-center h-11 w-11 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#a3a3a3]">
                  03
                </span>
              </div>
              <h3 className="mt-5 font-display-leo text-[20px] font-semibold text-[#0d0d0d]">
                Website Opportunity Detection
              </h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#575757]">
                Identify businesses with no website, existing websites or unverified website
                status so teams prioritise high-opportunity prospects.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 pt-4 border-t border-[#f1f1f1]">
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                No Website
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                Existing Site
              </span>
              <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                Unverified
              </span>
            </div>
          </motion.article>

          {/* Card 4: Outreach Management (2 cols) */}
          <motion.article
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.18 }}
            whileHover={{ y: -4 }}
            className="md:col-span-2 group rounded-[28px] bg-white border border-[#e3e3e3] p-7 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.08)] hover:shadow-[0_24px_55px_-18px_rgba(0,153,255,0.18)] hover:border-[#0099ff]/40 transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="grid place-items-center h-11 w-11 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
                  <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#a3a3a3]">
                  04
                </span>
              </div>
              <h3 className="mt-5 font-display-leo text-[20px] font-semibold text-[#0d0d0d]">
                Outreach Management
              </h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#575757]">
                Organise WhatsApp outreach, prospect responses and scheduled follow-ups without
                losing context across spreadsheets.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-xl bg-[#f7f8fa] border border-[#e3e3e3] px-3 py-2.5 text-[12px]">
              <span className="font-medium text-[#0d0d0d]">Follow-up Cadence</span>
              <span className="rounded-full bg-[#0099ff]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0099ff]">
                Stage Tracked
              </span>
            </div>
          </motion.article>

          {/* Card 5: Business Analytics (2 cols) */}
          <motion.article
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.24 }}
            whileHover={{ y: -4 }}
            className="md:col-span-2 group rounded-[28px] bg-white border border-[#e3e3e3] p-7 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.08)] hover:shadow-[0_24px_55px_-18px_rgba(0,153,255,0.18)] hover:border-[#0099ff]/40 transition-all duration-300 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="grid place-items-center h-11 w-11 rounded-2xl bg-[#0099ff]/10 text-[#0099ff]">
                  <BarChart3 className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#a3a3a3]">
                  05
                </span>
              </div>
              <h3 className="mt-5 font-display-leo text-[20px] font-semibold text-[#0d0d0d]">
                Business Analytics
              </h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#575757]">
                Track lead discovery volume, outreach activity, response rates and conversion
                performance in one clean view.
              </p>
            </div>

            <div className="mt-6 flex items-end gap-1.5 h-10 pt-2 border-t border-[#f1f1f1]" aria-hidden="true">
              {[42, 60, 50, 78, 68, 92, 85].map((height, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-md bg-[#0099ff]/20 group-hover:bg-[#0099ff] transition-colors duration-300"
                  style={{ height: `${height}%`, transitionDelay: `${idx * 30}ms` }}
                />
              ))}
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
