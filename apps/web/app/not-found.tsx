import Link from 'next/link';
import { Leaf } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-canvas px-4 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white">
        <Leaf className="h-6 w-6" />
      </span>
      <h1 className="text-3xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-ink-secondary">
        The EcoTrack route you requested does not exist or has moved.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        Return to Home
      </Link>
    </div>
  );
}
