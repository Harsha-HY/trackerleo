export const CORE_CAPABILITIES = [
  {
    id: 'ai-search',
    title: 'AI Business Search',
    description: 'Search using natural-language instructions instead of rigid filter trees.',
    example: 'Find 100 salons in Mysuru',
    tag: 'Natural Language',
    accent: 'from-[#0099ff]/20 to-sky-400/5',
  },
  {
    id: 'smart-discovery',
    title: 'Smart Lead Discovery',
    description: 'Discover businesses and organise available business information in structured profiles.',
    tag: 'Structured Profiles',
    accent: 'from-cyan-400/20 to-[#0099ff]/5',
  },
  {
    id: 'website-detection',
    title: 'Website Opportunity Detection',
    description: 'Identify businesses with no website, existing websites or unverified website status.',
    tag: 'Gap Signals',
    accent: 'from-amber-400/20 to-orange-400/5',
  },
  {
    id: 'outreach-management',
    title: 'Outreach Management',
    description: 'Organise WhatsApp outreach, responses and follow-ups in one structured pipeline.',
    tag: 'Outreach Pipeline',
    accent: 'from-emerald-400/20 to-teal-400/5',
  },
  {
    id: 'business-analytics',
    title: 'Business Analytics',
    description: 'Track lead activity, responses and conversion performance across campaigns.',
    tag: 'Performance Insights',
    accent: 'from-indigo-400/20 to-[#0099ff]/5',
  },
] as const;

export const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Enter your search',
    description:
      'Type what you are looking for in plain language — category, city or neighbourhood.',
    sample: 'Example: “Find 100 salons in Mysuru”',
  },
  {
    number: '02',
    title: 'AI understands your requirements',
    description:
      'Intent, business category, target geography and opportunity criteria are parsed automatically.',
    sample: 'Structured query parameters',
  },
  {
    number: '03',
    title: 'Discover and organise business leads',
    description:
      'Structured prospect lists are compiled with website status tags — no website, has website or unknown.',
    sample: 'Website status classification',
  },
  {
    number: '04',
    title: 'Manage outreach and track results',
    description:
      'Coordinate WhatsApp follow-ups, log prospect responses and monitor pipeline momentum.',
    sample: 'Stage-by-stage outreach tracking',
  },
] as const;

export const LEOAXIS_FACTS = [
  {
    value: '2020',
    label: 'Founded in Hyderabad',
    detail: 'DPIIT-recognized startup building practical digital products since 2020.',
  },
  {
    value: '28+',
    label: 'Live client projects',
    detail: 'Production websites, e-commerce platforms, mobile apps and custom software.',
  },
  {
    value: '10+',
    label: 'Sectors served',
    detail: 'Spanning Government, Healthcare, Education, Retail, Hospitality, Finance and NGOs.',
  },
  {
    value: 'IN + IE',
    label: 'India & Ireland',
    detail: 'Delivering engineering and digital solutions from Hyderabad to global teams.',
  },
] as const;
