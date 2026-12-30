import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';
import { SafeImage } from '../components/SafeImage';
import { WorkflowVideoShowcase } from '../components/WorkflowVideoShowcase';
import { useIssues } from '../context/IssuesContext';
import { HERO_CITY_IMAGE } from '../data/hyderabadDemoData';

export function LandingPage() {
  const { issues } = useIssues();

  const stats = useMemo(() => {
    const total = issues.length;
    const demoCount = issues.filter((i) => i.isDemo).length;
    const liveCount = total - demoCount;
    const resolved = issues.filter((i) => i.status === 'Resolved').length;
    const openCritical = issues.filter(
      (i) => i.severity === 'Critical' && i.status !== 'Resolved' && i.status !== 'Rejected',
    ).length;
    const areas = new Set(issues.map((i) => i.area)).size;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    return {
      total,
      demoCount,
      liveCount,
      resolved,
      openCritical,
      areas,
      resolutionRate,
      cards: [
        { label: 'Demonstration reports', value: `${demoCount}` },
        { label: 'Hyderabad corridors', value: `${areas}` },
        { label: 'Resolved in workflow', value: `${resolved}` },
        { label: 'Resolution rate', value: `${resolutionRate}%` },
      ],
    };
  }, [issues]);

  const modules = [
    {
      index: '01',
      title: 'Urban Intelligence Dashboard',
      meta: `${stats.total} active records · ${stats.openCritical} critical open`,
      description:
        'KPI summaries, severity distribution, resolution timelines, an interactive map preview, and a grounded AI assistant.',
      to: '/dashboard',
      cta: 'Open dashboard',
    },
    {
      index: '02',
      title: 'Citizen Issue Reporting',
      meta: '4-step guided intake · Gemini AI triage',
      description:
        'Submit infrastructure or environmental observations with photo upload, map pinning, duplicate checks, and instant report IDs.',
      to: '/report',
      cta: 'Start a report',
    },
    {
      index: '03',
      title: 'Interactive Hyderabad Map',
      meta: `${stats.areas} corridors pinned · Keyless OpenStreetMap`,
      description:
        'Full-screen Leaflet visualization with severity-colored markers, corridor jumps, category filters, and inspection popups.',
      to: '/map',
      cta: 'Launch live map',
    },
    {
      index: '04',
      title: 'Issue Explorer & Tracking',
      meta: `${stats.resolved} resolved · Search & timeline views`,
      description:
        'Search, sort, and filter every demonstration and live report across table and card views with full status history.',
      to: '/issues',
      cta: 'Explore issues',
    },
  ];

  const steps = [
    {
      number: '01',
      title: 'Capture field reports',
      body: 'Citizens document an infrastructure or environmental problem with a clear photo and pinned map location.',
    },
    {
      number: '02',
      title: 'Structure with AI',
      body: 'Gemini analyzes the description and photograph to propose a standardized category and concise summary.',
    },
    {
      number: '03',
      title: 'Prioritize clearly',
      body: 'Transparent severity rules highlight urgent items and surface nearby related reports for human review.',
    },
    {
      number: '04',
      title: 'Track resolution',
      body: 'Coordinators record status transitions while communities follow progress openly through completion.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F4F7FC]">
      <MarketingHeader />

      {/* Hero Section */}
      <section className="border-b border-slate-400/14">
        <div className="mx-auto max-w-7xl px-5 pb-20 pt-14 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-14">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <p className="text-xs font-medium tracking-[0.06em] text-[#39D5F2]">
                Urban intelligence platform · Hyderabad demonstration
              </p>
              <h1 className="mt-4 text-[clamp(2.25rem,4.1vw,3.5rem)] font-bold leading-[1.06] tracking-[-0.03em] text-[#F4F7FC]">
                Making Cities Intelligent. Making Communities Stronger.
              </h1>
              <p className="mt-5 max-w-[54ch] text-[15px] leading-[1.65] text-[#91A0B8] sm:text-base">
                ECHOS turns citizen infrastructure reports into spatial insight,
                transparent prioritization, and coordinated urban action.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/dashboard"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#438BFF] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6] whitespace-nowrap shrink-0"
                >
                  Explore Intelligence Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/report"
                  className="inline-flex h-11 items-center rounded-lg border border-slate-400/24 px-5 text-sm font-medium text-[#F4F7FC] transition-colors duration-150 hover:bg-[#111C2E] whitespace-nowrap shrink-0"
                >
                  Report a Civic Issue
                </Link>
              </div>
            </motion.div>

            {/* Framed Hyderabad Visual */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="overflow-hidden rounded-xl border border-slate-400/18 bg-[#0D1525]">
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <SafeImage
                    src={HERO_CITY_IMAGE}
                    alt="Aerial midnight view of Hyderabad's modern skyline and cable-stayed bridge"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080D18]/88 via-[#080D18]/18 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
                    <div>
                      <p className="text-[11px] font-medium text-[#91A0B8]">
                        Demonstration geography ·{' '}
                        <span className="font-[var(--font-mono)] tabular-nums text-[#39D5F2]">
                          {stats.demoCount} sample records
                          {stats.liveCount > 0 ? ` · ${stats.liveCount} live` : ''}
                        </span>
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#F4F7FC]">
                        Hyderabad, Telangana, India
                      </p>
                    </div>
                    <Link
                      to="/map"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300/25 bg-[#080D18]/80 px-3 text-xs font-medium text-[#F4F7FC] backdrop-blur-sm transition-colors hover:border-[#39D5F2] whitespace-nowrap shrink-0"
                    >
                      Open map
                      <ArrowRight className="h-3 w-3 text-[#39D5F2]" />
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Platform Statistics Strip */}
      <section className="border-b border-slate-400/14 bg-[#0B1220]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 divide-y divide-slate-400/12 sm:divide-y-0 lg:grid-cols-4 lg:divide-x lg:divide-slate-400/12">
            {stats.cards.map((stat, idx) => (
              <div
                key={stat.label}
                className={`py-8 ${idx > 0 ? 'lg:pl-8' : ''} ${idx % 2 === 1 ? 'pl-6 sm:pl-0 lg:pl-8' : ''} ${idx < 3 ? 'lg:pr-8' : ''}`}
              >
                <p className="font-[var(--font-mono)] text-3xl font-semibold tracking-tight text-[#F4F7FC] tabular-nums sm:text-[34px]">
                  {stat.value}
                </p>
                <p className="mt-1.5 text-xs text-[#91A0B8]">{stat.label}</p>
              </div>
            ))}
          </div>
          <p className="border-t border-slate-400/10 py-3 text-xs text-[#91A0B8]">
            Pre-loaded Hyderabad records are fictional demonstration data.
            {stats.liveCount > 0
              ? ` ${stats.liveCount} live report(s) submitted during this session are included across every view.`
              : ' Submitting a new report updates every dashboard view immediately.'}
          </p>
        </div>
      </section>

      {/* Looping Workflow Video Showcase */}
      <WorkflowVideoShowcase />

      {/* How ECHOS Works */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.06em] text-[#39D5F2]">Workflow</p>
            <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-[#F4F7FC] sm:text-3xl">
              Four clear steps from report to resolution.
            </h2>
          </div>
          <Link
            to="/about#how-it-works"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#91A0B8] transition-colors hover:text-[#F4F7FC] whitespace-nowrap shrink-0"
          >
            Read methodology
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.number} className="border-t border-slate-400/20 pt-5">
              <span className="font-[var(--font-mono)] text-xs text-[#39D5F2]">
                {step.number}
              </span>
              <h3 className="mt-3 text-base font-semibold text-[#F4F7FC]">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#91A0B8]">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Dedicated Workspace Modules */}
      <section className="border-y border-slate-400/14 bg-[#0B1220]">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.06em] text-[#91A0B8]">Platform</p>
            <h2 className="mt-2.5 text-2xl font-semibold tracking-tight text-[#F4F7FC] sm:text-3xl">
              Dedicated workspaces for every role.
            </h2>
          </div>

          <div className="mt-12 overflow-hidden rounded-xl border border-slate-400/14 bg-[#0D1525] grid md:grid-cols-2 divide-y md:divide-y-0 divide-slate-400/14">
            {modules.map((mod, idx) => (
              <Link
                key={mod.to}
                to={mod.to}
                className={`group flex flex-col justify-between p-7 sm:p-8 transition-colors duration-150 hover:bg-[#111C2E] ${
                  idx % 2 === 1 ? 'md:border-l md:border-slate-400/14' : ''
                } ${idx >= 2 ? 'md:border-t md:border-slate-400/14' : ''}`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#91A0B8]">
                    <span className="font-[var(--font-mono)] text-[#39D5F2]">{mod.index}</span>
                    <span className="font-[var(--font-mono)] text-[11px] tabular-nums">
                      {mod.meta}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold text-[#F4F7FC] transition-colors group-hover:text-[#39D5F2]">
                    {mod.title}
                  </h3>
                  <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-[#91A0B8]">
                    {mod.description}
                  </p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#39D5F2]">
                  {mod.cta}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Conversion Band */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="flex flex-col gap-8 border-t border-slate-400/18 pt-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-[#F4F7FC] sm:text-4xl">
              Explore Hyderabad’s civic intelligence workspace.
            </h2>
            <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-[#91A0B8] sm:text-base">
              Review live demonstration records across eight corridors or submit a new
              structured report analyzed by Gemini AI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <Link
              to="/dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#438BFF] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#3577E6] whitespace-nowrap shrink-0"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/report"
              className="inline-flex h-11 items-center rounded-lg border border-slate-400/24 px-5 text-sm font-medium text-[#F4F7FC] transition-colors duration-150 hover:bg-[#111C2E] whitespace-nowrap shrink-0"
            >
              Report a Civic Issue
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
