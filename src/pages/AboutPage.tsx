import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { MarketingHeader } from '../components/MarketingHeader';
import { MarketingFooter } from '../components/MarketingFooter';

const PRINCIPLES = [
  {
    index: '01',
    title: 'Responsible AI triage',
    body: 'Gemini assists with categorization, concise summaries, and duplicate proximity suggestions. It never fabricates measurements, never discards reports automatically, and clearly states uncertainty.',
  },
  {
    index: '02',
    title: 'Grounded geography',
    body: 'The demonstration dataset spans eight Hyderabad corridors — Gachibowli, Madhapur, Hitech City, Kukatpally, Miyapur, Secunderabad, Banjara Hills, and Mehdipatnam — with clearly labeled fictional sample records.',
  },
  {
    index: '03',
    title: 'Transparent prioritization',
    body: 'Severity classifications (Critical, High, Medium, Low) follow plain-language civic triage criteria and always permit human override by verified coordinators.',
  },
  {
    index: '04',
    title: 'Privacy & role integrity',
    body: 'Account email addresses remain isolated to owners and verified administrators. Public issue listings store strictly civic problem details without reporter contact information.',
  },
];

export function AboutPage() {
  return (
    <div className="min-h-screen bg-[#080D18] text-[#F4F7FC]">
      <MarketingHeader />

      <main className="mx-auto max-w-5xl px-5 py-16 sm:px-6 lg:px-8 lg:py-20">
        <p className="text-xs font-medium tracking-[0.06em] text-[#39D5F2]">About ECHOS</p>
        <h1 className="mt-3 max-w-3xl text-3xl font-bold tracking-[-0.025em] text-[#F4F7FC] sm:text-5xl sm:leading-[1.08]">
          Turning community observations into clear urban action.
        </h1>
        <p className="mt-6 max-w-[65ch] text-[15px] leading-[1.7] text-[#91A0B8] sm:text-base">
          ECHOS is an independent urban intelligence prototype built by ECHOS Technologies.
          It demonstrates how structured citizen reporting, spatial visualization, and
          grounded artificial intelligence help communities and coordinators understand
          infrastructure and environmental challenges faster.
        </p>

        {/* Editorial Principles Grid */}
        <section
          id="how-it-works"
          className="mt-14 grid gap-x-10 gap-y-10 border-t border-slate-400/14 pt-12 sm:grid-cols-2"
        >
          {PRINCIPLES.map((item) => (
            <div key={item.index}>
              <span className="font-[var(--font-mono)] text-xs text-[#39D5F2]">
                {item.index}
              </span>
              <h2 className="mt-2.5 text-lg font-semibold text-[#F4F7FC]">{item.title}</h2>
              <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#91A0B8]">
                {item.body}
              </p>
            </div>
          ))}
        </section>

        <section id="privacy" className="mt-16 border-t border-slate-400/14 pt-12">
          <h2 className="text-xl font-semibold text-[#F4F7FC]">Privacy & Data Notice</h2>
          <p className="mt-3 max-w-[68ch] text-sm leading-[1.7] text-[#91A0B8]">
            ECHOS is an independent urban intelligence prototype and is not affiliated with
            any official municipal government authority. Demonstration records shown in the
            dashboard, map, and explorer are fictional entries labeled as demo data. When
            signed in with Google Authentication, submitted reports are stored in Cloud
            Firestore without exposing your email address on public issue listings.
          </p>
        </section>

        <section id="terms" className="mt-12 border-t border-slate-400/14 pt-10">
          <h2 className="text-xl font-semibold text-[#F4F7FC]">Terms of Prototype Use</h2>
          <p className="mt-3 max-w-[68ch] text-sm leading-[1.7] text-[#91A0B8]">
            AI-generated severity assessments and recommended actions are decision-support
            suggestions only and do not constitute official emergency determinations or
            engineering certifications. For real-world life-safety emergencies, always
            contact official local emergency services.
          </p>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <Link
              to="/report"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#438BFF] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3577E6]"
            >
              Try Citizen Reporting
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex h-10 items-center rounded-lg border border-slate-400/22 px-5 text-sm font-medium text-[#F4F7FC] transition-colors hover:bg-[#111C2E]"
            >
              Contact Team
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
