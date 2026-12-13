'use client';

import React, { useEffect, useState } from 'react';
import { CollectionStatus, PLASTIC_CATEGORY_LABELS } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { apiFetch } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';
import type { PartnerAssignment } from '../dashboard/page';

export default function PartnerHistoryPage() {
  const [items, setItems] = useState<PartnerAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<PartnerAssignment[]>('/collections')
      .then((res) =>
        setItems(
          res.filter((i) =>
            [CollectionStatus.VERIFIED, CollectionStatus.COLLECTED, CollectionStatus.REJECTED].includes(
              i.status,
            ),
          ),
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell portal="partner">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Disposal & Verification History</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Auditable record of completed pickups, destination facilities, and admin verification.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-44 w-full" />
        ) : items.length === 0 ? (
          <EmptyState
            title="No completed disposal records"
            description="Verified and completed collections will appear here."
          />
        ) : (
          <div className="space-y-3">
            {items.map((a) => (
              <Card key={a.id}>
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={a.status === CollectionStatus.VERIFIED ? 'emerald' : 'neutral'}>
                        {a.status}
                      </Badge>
                      <span className="text-xs font-medium text-ink-muted">
                        {a.institution.name}
                      </span>
                    </div>
                    <span className="text-xs text-ink-muted">
                      {a.collectionRecord
                        ? formatLocalDateTime(a.collectionRecord.collectedAt)
                        : formatLocalDateTime(a.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold text-ink">{a.locationText}</p>
                  <p className="text-xs text-ink-secondary">
                    {PLASTIC_CATEGORY_LABELS[a.wasteCategory]}
                    {a.collectionRecord
                      ? ` · Verified Actual Weight: ${a.collectionRecord.actualWeightKg} kg · Facility: ${a.collectionRecord.destinationFacility} (${a.collectionRecord.disposalMethod})`
                      : ''}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
