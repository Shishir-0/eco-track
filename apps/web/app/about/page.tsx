import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-4xl flex-1 space-y-10 px-4 py-16 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">About EcoTrack</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">
            Built for accountable sustainability across campuses and communities
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-secondary">
            EcoTrack unites personal behavior analytics, localized waste segregation education,
            geospatial litter reporting, and verified waste partner logistics into a single
            transparent platform.
          </p>
        </div>

        <section id="privacy" className="rounded-xl border border-surface-border bg-white p-6">
          <h2 className="text-xl font-semibold text-ink">Privacy Policy Summary</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            EcoTrack collects only essential account, consumption, and explicitly permitted
            geolocation data required to route campus waste reports. Passwords are hashed using
            Argon2id, refresh sessions are rotated via HttpOnly cookies, and institution
            administrators only access records within their authorized institution boundary.
          </p>
        </section>

        <section id="terms" className="rounded-xl border border-surface-border bg-white p-6">
          <h2 className="text-xl font-semibold text-ink">Terms & Methodology Integrity</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Product weights displayed in the plastic tracker are standardized catalogue estimates
            unless physically weighed by a verified partner. AI-assisted segregation classifications
            are advisory predictions and do not replace local municipal or campus recycling rules.
          </p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
