import Link from 'next/link';
import { Award, BarChart3, MapPin, Package, Recycle, Sparkles, Truck } from 'lucide-react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Card, CardContent } from '@/components/ui/card';

const featureDetails = [
  {
    icon: Package,
    title: 'Standardized Plastic Consumption Tracker',
    points: [
      'Nine structured single-use plastic categories with configurable database weights.',
      'Snapshots historical product weights at log time so catalogue revisions never corrupt past trends.',
      'Daily, weekly, and monthly summaries with full pagination and search.',
    ],
  },
  {
    icon: Sparkles,
    title: 'Personalized Alternative Recommendation Engine',
    points: [
      'Analyzes trailing 30-day consumption frequency and plastic weight per category.',
      'Ranks non-adopted reusable alternatives highest where plastic footprint is greatest.',
      'Tracks habit adoption status transparently without fabricating savings.',
    ],
  },
  {
    icon: Recycle,
    title: 'Waste Segregation Assistant & Quizzes',
    points: [
      'Supports Wet, Dry, Sanitary, and Special Care waste streams aligned with Indian SWM 2016.',
      'Includes preparation steps, contamination warnings, and recyclability caveats.',
      'Interactive backend-scored quiz and clearly labelled AI-assisted stream predictor.',
    ],
  },
  {
    icon: MapPin,
    title: 'Geospatial Plastic Litter Reporting',
    points: [
      'Browser geolocation + interactive map pin picker + photo evidence upload.',
      'PostGIS ST_DWithin duplicate detection prevents redundant reports within 35 meters.',
      'Complete audit trail from SUBMITTED through APPROVED, ASSIGNED, and RESOLVED.',
    ],
  },
  {
    icon: Truck,
    title: 'Waste Management Partner Portal',
    points: [
      'Dedicated portal for haulers and MRFs to accept, schedule, and execute pickups.',
      'Records physically weighed collection quantities, destination facilities, and photo evidence.',
      'Strict distinction between estimated, citizen-reported, and physically verified waste.',
    ],
  },
  {
    icon: BarChart3,
    title: 'Institutional Analytics & Exports',
    points: [
      'Strict tenant isolation ensures admins only view their institution data.',
      'Department benchmarks, hotspot clusters, and challenge participation metrics.',
      'Instant CSV and formatted PDF sustainability reports generated from live PostgreSQL queries.',
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Platform Architecture</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">
            Every capability required for campus and community plastic governance
          </h1>
          <p className="mt-4 text-base text-ink-secondary">
            Built end-to-end with NestJS, PostgreSQL + PostGIS, and Next.js so every action flows
            from personal habit logging to verified waste recovery.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
          {featureDetails.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardContent className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h2 className="text-lg font-semibold text-ink">{item.title}</h2>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm text-ink-secondary">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <Award className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="mt-12 flex justify-center">
          <Link
            href="/register"
            className="rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Start Using EcoTrack
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
