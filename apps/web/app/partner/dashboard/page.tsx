'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, Truck } from 'lucide-react';
import { CollectionStatus, PLASTIC_CATEGORY_LABELS, PlasticCategory } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { apiFetch } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';

export interface PartnerAssignment {
  id: string;
  institutionId: string;
  wasteCategory: PlasticCategory;
  estimatedWeightKg: number;
  locationText: string;
  scheduledFor: string | null;
  status: CollectionStatus;
  createdAt: string;
  institution: { id: string; name: string; city: string };
  collectionRecord: {
    id: string;
    actualWeightKg: number;
    destinationFacility: string;
    disposalMethod: string;
    evidencePhotoUrl: string | null;
    collectedAt: string;
    verifiedAt: string | null;
  } | null;
}

export default function PartnerDashboardPage() {
  const [items, setItems] = useState<PartnerAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PartnerAssignment[]>('/collections');
      setItems(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendingCount = items.filter((i) => i.status === CollectionStatus.PENDING).length;
  const activeCount = items.filter((i) =>
    [CollectionStatus.ACCEPTED, CollectionStatus.SCHEDULED, CollectionStatus.COLLECTED].includes(
      i.status,
    ),
  ).length;
  const verifiedItems = items.filter((i) => i.status === CollectionStatus.VERIFIED);
  const totalVerifiedKg = verifiedItems.reduce(
    (sum, i) => sum + (i.collectionRecord?.actualWeightKg ?? 0),
    0,
  );

  return (
    <AppShell portal="partner">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Waste Management Partner Portal
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Manage assigned campus pickups, record physical weights, and submit facility disposal evidence.
            </p>
          </div>
          <Link href="/partner/assignments">
            <Button>Review Assignments</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Pending Requests</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{pendingCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Active / In Progress</span>
                <Truck className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{activeCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Physically Verified Collected</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700">
                {totalVerifiedKg.toFixed(1)} kg
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Assignments</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-32 w-full" />
            ) : items.length === 0 ? (
              <EmptyState
                title="No collection assignments yet"
                description="Institutional administrators will dispatch assignments here."
              />
            ) : (
              <div className="space-y-3">
                {items.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-surface-border p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone={a.status === CollectionStatus.VERIFIED ? 'emerald' : 'amber'}>
                          {a.status}
                        </Badge>
                        <span className="text-xs font-medium text-ink-muted">
                          {a.institution.name}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold text-ink">{a.locationText}</p>
                      <p className="text-xs text-ink-secondary">
                        {PLASTIC_CATEGORY_LABELS[a.wasteCategory]} · Est. {a.estimatedWeightKg} kg
                        {a.scheduledFor ? ` · Scheduled ${formatLocalDateTime(a.scheduledFor)}` : ''}
                      </p>
                    </div>
                    <Link href="/partner/collections">
                      <Button size="sm" variant="outline">
                        Manage
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
