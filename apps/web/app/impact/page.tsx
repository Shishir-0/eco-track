'use client';

import React, { useEffect, useState } from 'react';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { PublicFooter } from '@/components/layout/public-footer';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/states';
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

export default function ImpactPage() {
  const [data, setData] = useState<PublicImpactData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<PublicImpactData>('/analytics/impact', { skipAuthRetry: true })
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas">
      <PublicNavbar />
      <main className="mx-auto max-w-6xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Transparency & Verification
            </p>
            <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">
              Platform Environmental Impact
            </h1>
          </div>
          {data && <Badge tone="amber">{data.dataClassification.replace(/_/g, ' ')}</Badge>}
        </div>

        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-secondary">
          EcoTrack never fabricates live impact statistics or unverified carbon claims. Metrics
          below distinguish clearly between estimated consumption footprints and physically weighed
          collections verified by institutional administrators.
        </p>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Skeleton key={n} className="h-32 w-full" />
            ))}
          </div>
        ) : data ? (
          <>
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardContent className="p-6">
                  <p className="text-xs font-medium text-ink-muted">Active Participating Institutions</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{data.institutionsActive}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <p className="text-xs font-medium text-ink-muted">Estimated Plastic Items Logged</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                    {data.estimatedPlasticItemsTracked.toLocaleString()}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <p className="text-xs font-medium text-ink-muted">Estimated Plastic Weight Logged</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                    {data.estimatedPlasticWeightKg} kg
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <p className="text-xs font-medium text-ink-muted">Physically Verified Collected Waste</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700">
                    {data.verifiedCollectedWasteKg} kg
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {data.verifiedCollectionsCount} verified MRF/partner pickups
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <p className="text-xs font-medium text-ink-muted">Reusable Alternatives Adopted</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                    {data.reusableAlternativesAdopted}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <p className="text-xs font-medium text-ink-muted">Community Waste Reports</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                    {data.wasteReportsSubmitted}
                  </p>
                </CardContent>
              </Card>
            </div>
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <strong>Disclosure:</strong> {data.disclosure}
            </div>
          </>
        ) : (
          <p className="mt-8 text-sm text-ink-muted">Impact telemetry unavailable right now.</p>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
