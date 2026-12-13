'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  CollectionStatus,
  PLASTIC_CATEGORY_LABELS,
  PlasticCategory,
} from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError, resolveApiMediaUrl } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';

interface AdminCollectionRow {
  id: string;
  wasteCategory: PlasticCategory;
  estimatedWeightKg: number;
  locationText: string;
  status: CollectionStatus;
  createdAt: string;
  partner: { id: string; firstName: string; lastName: string; email: string };
  collectionRecord: {
    actualWeightKg: number;
    destinationFacility: string;
    disposalMethod: string;
    evidencePhotoUrl: string | null;
    collectedAt: string;
    verifiedAt: string | null;
  } | null;
}

interface PartnerOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export default function AdminCollectionsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<AdminCollectionRow[]>([]);
  const [partners, setPartners] = useState<PartnerOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [partnerId, setPartnerId] = useState('');
  const [wasteCategory, setWasteCategory] = useState<PlasticCategory>(PlasticCategory.BOTTLES);
  const [estimatedWeightKg, setEstimatedWeightKg] = useState('15');
  const [locationText, setLocationText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [colRes, partRes] = await Promise.all([
        apiFetch<AdminCollectionRow[]>('/admin/collections'),
        apiFetch<PartnerOption[]>('/collections/partners'),
      ]);
      setItems(colRes);
      setPartners(partRes);
      if (partRes.length > 0 && !partnerId) setPartnerId(partRes[0].id);
    } finally {
      setLoading(false);
    }
  }, [partnerId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/collections', {
        method: 'POST',
        body: JSON.stringify({
          partnerId,
          wasteCategory,
          estimatedWeightKg: Number(estimatedWeightKg),
          locationText,
        }),
      });
      toast({ title: 'Collection assigned to partner', variant: 'success' });
      setLocationText('');
      load();
    } catch (err) {
      toast({
        title: 'Assignment failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleVerify = async (id: string) => {
    try {
      await apiFetch(`/collections/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: CollectionStatus.VERIFIED,
          reasonOrNotes: 'Collection evidence and weight verified by administrator.',
        }),
      });
      toast({
        title: 'Collection verified',
        description: 'Physically verified weight reflected in institutional analytics.',
        variant: 'success',
      });
      load();
    } catch (err) {
      toast({
        title: 'Verification failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Collection Coordination & Evidence Verification
        </h1>

        <Card>
          <CardHeader>
            <CardTitle>Create Collection Assignment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAssign} className="grid grid-cols-1 gap-3 md:grid-cols-5">
              <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName}
                  </option>
                ))}
              </Select>
              <Select
                value={wasteCategory}
                onChange={(e) => setWasteCategory(e.target.value as PlasticCategory)}
              >
                {Object.entries(PLASTIC_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                step="0.5"
                min="0.5"
                placeholder="Est. kg"
                value={estimatedWeightKg}
                onChange={(e) => setEstimatedWeightKg(e.target.value)}
                required
              />
              <Input
                placeholder="Campus Pickup Location"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                required
              />
              <Button type="submit">Dispatch</Button>
            </form>
          </CardContent>
        </Card>

        {loading ? (
          <Skeleton className="h-44 w-full" />
        ) : (
          <div className="space-y-4">
            {items.map((c) => (
              <Card key={c.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={c.status === CollectionStatus.VERIFIED ? 'emerald' : 'amber'}
                      >
                        {c.status}
                      </Badge>
                      <span className="text-xs text-ink-muted">
                        Partner: {c.partner.firstName} {c.partner.lastName} ·{' '}
                        {formatLocalDateTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="font-semibold text-ink">{c.locationText}</p>
                    <p className="text-xs text-ink-secondary">
                      {PLASTIC_CATEGORY_LABELS[c.wasteCategory]} · Estimated: {c.estimatedWeightKg} kg
                    </p>
                    {c.collectionRecord && (
                      <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950">
                        <p className="font-semibold">
                          Submitted Physical Weight: {c.collectionRecord.actualWeightKg} kg
                        </p>
                        <p>
                          Facility: {c.collectionRecord.destinationFacility} ·{' '}
                          {c.collectionRecord.disposalMethod}
                        </p>
                        {c.collectionRecord.evidencePhotoUrl && (
                          <img
                            src={resolveApiMediaUrl(c.collectionRecord.evidencePhotoUrl) ?? ''}
                            alt="Collection evidence"
                            className="mt-2 h-24 w-auto rounded border border-emerald-200 object-cover"
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {c.status === CollectionStatus.COLLECTED && (
                    <Button size="sm" onClick={() => handleVerify(c.id)}>
                      <CheckCircle2 className="h-4 w-4" />
                      Verify Collection Evidence
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
