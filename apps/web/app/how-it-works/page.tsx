import Link from 'next/link';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';

const stages = [
  {
    num: '01',
    name: 'Measure',
    summary: 'Record daily single-use plastics against a standardized catalogue.',
    detail:
      'Every logged entry computes plastic mass using W = Σ(Qi × Mi) and locks the unit weight snapshot at entry time so historical reporting remains accurate.',
  },
  {
    num: '02',
    name: 'Understand',
    summary: 'Visualize trends, baselines, and category hot-spots.',
    detail:
      'Interactive charts break down daily, weekly, and monthly consumption by category and compare current intake against your baseline period.',
  },
  {
    num: '03',
    name: 'Reduce',
    summary: 'Swap high-frequency plastics for durable alternatives.',
    detail:
      'Our backend recommendation engine prioritizes reusable alternatives targeting the plastic categories you log most often.',
  },
  {
    num: '04',
    name: 'Recycle',
    summary: 'Segregate properly and report campus plastic litter.',
    detail:
      'Consult local Wet, Dry, Sanitary, and Special Care rules, pass literacy quizzes, and submit geotagged litter reports for administrator verification.',
  },
  {
    num: '05',
    name: 'Improve',
    summary: 'Close the loop with verified pickups and institutional analytics.',
    detail:
      'Waste partners weigh and log recovered plastics at Material Recovery Facilities, giving administrators verified diversion figures alongside reduction trends.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-5xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Methodology</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">
          How EcoTrack works: From awareness to verified recovery
        </h1>
        <div className="mt-10 space-y-5">
          {stages.map((s) => (
            <div
              key={s.num}
              className="flex flex-col gap-4 rounded-xl border border-surface-border bg-white p-6 sm:flex-row sm:items-start"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 font-mono text-sm font-bold text-white">
                {s.num}
              </div>
              <div>
                <h2 className="text-xl font-semibold text-ink">{s.name}</h2>
                <p className="mt-1 text-sm font-medium text-emerald-700">{s.summary}</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{s.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <h3 className="text-lg font-semibold text-ink">Ready to track your first week?</h3>
          <Link
            href="/register"
            className="mt-4 inline-block rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Create Account
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
