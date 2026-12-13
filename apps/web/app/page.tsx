'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Leaf,
  MapPin,
  Package,
  Recycle,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { apiFetch } from '@/services/api-client';

interface PublicImpactData {
  dataClassification: string;
  institutionsActive: number;
  estimatedPlasticItemsTracked: number;
  estimatedPlasticWeightKg: number;
  verifiedCollectedWasteKg: number;
  verifiedCollectionsCount: number;
  reusableAlternativesAdopted: number;
  wasteReportsSubmitted: number;
  disclosure: string;
}

const workflowSteps = [
  { step: '01', title: 'Measure', desc: 'Log single-use plastic items in seconds using standardized weight estimates.' },
  { step: '02', title: 'Understand', desc: 'Spot high-frequency plastic categories and weekly trend shifts.' },
  { step: '03', title: 'Reduce', desc: 'Adopt personalized reusable alternatives tailored to your consumption.' },
  { step: '04', title: 'Recycle', desc: 'Sort correctly with local waste segregation rules and report litter hotspots.' },
  { step: '05', title: 'Improve', desc: 'Earn verified sustainability milestones and drive institutional reductions.' },
];

const features = [
  {
    icon: Package,
    title: 'Plastic Consumption Tracker',
    desc: 'Log bottles, wrappers, carry bags, cups, cutlery, and takeout containers with configurable weight estimates.',
  },
  {
    icon: Sparkles,
    title: 'Alternative Recommendation Engine',
    desc: 'Receive ranked reusable product recommendations directly matched to your highest-frequency plastic categories.',
  },
  {
    icon: Recycle,
    title: 'Waste Segregation Assistant',
    desc: 'Searchable material disposal instructions, contamination warnings, and interactive sorting quizzes.',
  },
  {
    icon: MapPin,
    title: 'Geospatial Waste Reporting',
    desc: 'Report plastic litter with GPS coordinates, photo evidence, duplicate protection, and full admin verification.',
  },
  {
    icon: Award,
    title: 'Challenges & Leaderboards',
    desc: 'Server-verified daily, weekly, and monthly sustainability challenges across individuals and departments.',
  },
  {
    icon: BarChart3,
    title: 'Institutional & Partner Analytics',
    desc: 'Monitor campus footprints, verify collection pickups, and export audit-ready CSV & PDF sustainability reports.',
  },
];

export default function HomePage() {
  const [impact, setImpact] = useState<PublicImpactData | null>(null);

  useEffect(() => {
    apiFetch<PublicImpactData>('/analytics/impact', { skipAuthRetry: true })
      .then(setImpact)
      .catch(() => setImpact(null));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas">
      <PublicNavbar />

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section className="border-b border-surface-border bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7"
            >
              <Badge tone="emerald" className="mb-4">
                Environmental Intelligence for Individuals & Campuses
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
                Track Your Plastic. Transform Your Impact.
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-secondary">
                Make sustainable living measurable. Monitor plastic consumption, discover better
                alternatives and build cleaner communities with EcoTrack.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                >
                  Start Tracking
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/features"
                  className="inline-flex items-center gap-2 rounded-lg border border-surface-border bg-white px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
                >
                  Explore Platform
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-ink-muted">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Role-based portals for Users, Admins & Partners
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Estimated vs. Physically Verified separation
                </span>
              </div>
            </motion.div>

            {/* Sustainability Visualisation Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl border border-surface-border bg-surface-canvas p-6 shadow-elevated">
                <div className="flex items-center justify-between border-b border-surface-border pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                      <Leaf className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">Circular Action Loop</p>
                      <p className="text-xs text-ink-muted">Central sustainability methodology</p>
                    </div>
                  </div>
                  <Badge tone="emerald">Live System</Badge>
                </div>

                <div className="mt-5 space-y-3">
                  {[
                    { label: 'Measure Consumption', metric: 'W = Σ(Qi × Mi)', pct: 92 },
                    { label: 'Adopt Alternatives', metric: 'Ranked by usage', pct: 76 },
                    { label: 'Verify Waste Pickups', metric: 'Weighbridge MRF', pct: 84 },
                  ].map((row) => (
                    <div key={row.label} className="rounded-xl border border-surface-border bg-white p-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">{row.label}</span>
                        <span className="font-mono text-emerald-700">{row.metric}</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${row.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <p className="text-[11px] font-medium text-emerald-800">Verified Recovered</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-emerald-900">
                      {impact ? `${impact.verifiedCollectedWasteKg} kg` : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-surface-border bg-white p-3.5">
                    <p className="text-[11px] font-medium text-ink-muted">Active Institutions</p>
                    <p className="mt-1 text-xl font-bold tabular-nums text-ink">
                      {impact ? impact.institutionsActive : '—'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 2. Problem Section */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 rounded-2xl border border-surface-border bg-white p-8 md:grid-cols-2 md:p-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                The Awareness–Action Gap
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Most people care about plastic waste — almost no one can measure it.
              </h2>
            </div>
            <div className="space-y-4 text-sm leading-relaxed text-ink-secondary">
              <p>
                Daily single-use plastic happens in small, invisible habits: a morning coffee cup
                lining, a takeout container, two snack wrappers, and a retail bag. Without clear
                baseline measurement, reduction goals remain guesswork.
              </p>
              <p>
                For colleges and organizations, campus bins mix recyclable PET with wet organic
                waste, litter reports disappear into chat threads, and waste collection partners lack
                auditable pickup records. EcoTrack bridges every stage in one unified system.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Platform Features */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Platform Capabilities
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
              Six interconnected modules built for real action
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} className="transition-shadow hover:shadow-elevated">
                  <CardContent className="p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-ink">{f.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{f.desc}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* 4. How It Works */}
        <section className="border-y border-surface-border bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Central Workflow
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
                Measure → Understand → Reduce → Recycle → Improve
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {workflowSteps.map((s) => (
                <div
                  key={s.step}
                  className="rounded-xl border border-surface-border bg-surface-canvas p-5"
                >
                  <span className="font-mono text-xs font-bold text-emerald-700">STEP {s.step}</span>
                  <h3 className="mt-2 text-lg font-semibold text-ink">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-ink-secondary">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Environmental Impact Section */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Transparent Telemetry
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
                Measurable platform impact
              </h2>
            </div>
            {impact && (
              <Badge tone="amber">
                {impact.dataClassification === 'SAMPLE_SEED_DATA'
                  ? 'Sample / Demo Seed Data'
                  : impact.dataClassification === 'COMBINED_REAL_AND_DEMO_SEED'
                    ? 'Includes Demo Seed + Live Data'
                    : 'Live Verified Database Metrics'}
              </Badge>
            )}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-6">
                <p className="text-xs font-medium text-ink-muted">Plastic Items Tracked (Estimated)</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                  {impact ? impact.estimatedPlasticItemsTracked.toLocaleString() : '—'}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  ~{impact ? impact.estimatedPlasticWeightKg : '0'} kg total estimated footprint
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-xs font-medium text-ink-muted">Verified Collected Waste</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700">
                  {impact ? `${impact.verifiedCollectedWasteKg} kg` : '—'}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Across {impact ? impact.verifiedCollectionsCount : 0} verified partner pickups
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-xs font-medium text-ink-muted">Reusable Alternatives Adopted</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                  {impact ? impact.reusableAlternativesAdopted : '—'}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Recorded habit transitions</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-xs font-medium text-ink-muted">Community Waste Reports</p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                  {impact ? impact.wasteReportsSubmitted : '—'}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Geotagged campus litter reports</p>
              </CardContent>
            </Card>
          </div>
          {impact?.disclosure && (
            <p className="mt-4 text-xs text-ink-muted">{impact.disclosure}</p>
          )}
        </section>

        {/* 6. Institution Section */}
        <section className="border-t border-surface-border bg-white py-16">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Building2 className="h-3.5 w-3.5" />
                For Colleges, Universities & Organizations
              </div>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-ink">
                Institutional governance with strict tenant isolation
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink-secondary">
                Empower campus sustainability offices with department-level analytics, litter
                hotspot mapping, partner collection dispatch, and one-click CSV & PDF reporting.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-ink-secondary">
                <li className="flex items-center gap-2">
                  <TrendingDown className="h-4 w-4 text-emerald-600" />
                  Department-wise consumption benchmarking and reduction goals
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-emerald-600" />
                  PostGIS hotspot clustering and verified cleanup dispatch
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Auditable weighbridge verification from waste management partners
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-900 p-8 text-white shadow-elevated">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                Ready for Deployment
              </p>
              <h3 className="mt-2 text-2xl font-bold">Start Making Every Action Count.</h3>
              <p className="mt-3 text-sm leading-relaxed text-emerald-100">
                Register as a student or community member, or explore our pre-seeded demonstration
                portals for Institution Administrators and Waste Partners.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  Create Free Account
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg border border-emerald-400/50 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Sign In / Demo Access
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
