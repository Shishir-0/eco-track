import Link from 'next/link';
import { Leaf } from 'lucide-react';

export function PublicFooter() {
  return (
    <footer className="border-t border-surface-border bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Leaf className="h-4 w-4" />
              </span>
              <span className="text-base font-bold text-ink">EcoTrack</span>
            </Link>
            <p className="text-sm text-ink-muted">
              Transforming daily plastic consumption awareness into measurable institutional and
              community action.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
              <li><Link href="/features" className="hover:text-emerald-700">Features</Link></li>
              <li><Link href="/how-it-works" className="hover:text-emerald-700">How It Works</Link></li>
              <li><Link href="/impact" className="hover:text-emerald-700">Environmental Impact</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">Organization</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
              <li><Link href="/about" className="hover:text-emerald-700">About EcoTrack</Link></li>
              <li><Link href="/contact" className="hover:text-emerald-700">Contact & Partnerships</Link></li>
              <li><Link href="/register" className="hover:text-emerald-700">Get Started</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">Governance</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink-secondary">
              <li><span>Contact: sustainability@ecotrack.io</span></li>
              <li><Link href="/about#privacy" className="hover:text-emerald-700">Privacy Policy</Link></li>
              <li><Link href="/about#terms" className="hover:text-emerald-700">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-surface-border pt-6 text-xs text-ink-muted sm:flex-row">
          <p>© {new Date().getFullYear()} EcoTrack Sustainability Systems. All rights reserved.</p>
          <p>Measure → Understand → Reduce → Recycle → Improve</p>
        </div>
      </div>
    </footer>
  );
}
