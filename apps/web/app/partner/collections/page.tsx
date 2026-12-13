'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Calendar, CheckCircle2 } from 'lucide-react';
import { CollectionStatus, PLASTIC_CATEGORY_LABELS } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError, getAccessToken } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';
import type { PartnerAssignment } from '../dashboard/page';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export default function PartnerCollectionsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<PartnerAssignment[]>([]);
  const [loading, setLoading] = useState(true);

  const [schedulingItem, setSchedulingItem] = useState<PartnerAssignment | null>(null);
  const [scheduledFor, setScheduledFor] = useState('');

  const [evidenceItem, setEvidenceItem] = useState<PartnerAssignment | null>(null);
  const [actualWeightKg, setActualWeightKg] = useState('');
  const [destinationFacility, setDestinationFacility] = useState('CleanEarth Material Recovery Facility');
  const [disposalMethod, setDisposalMethod] = useState('Mechanical Recycling (Sorted Plastic)');
  const [evidencePhotoUrl, setEvidencePhotoUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<PartnerAssignment[]>('/collections');
      setItems(
        res.filter((i) =>
          [
            CollectionStatus.ACCEPTED,
            CollectionStatus.SCHEDULED,
            CollectionStatus.COLLECTED,
          ].includes(i.status),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSchedule = async () => {
    if (!schedulingItem || !scheduledFor) return;
    try {
      await apiFetch(`/collections/${schedulingItem.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: CollectionStatus.SCHEDULED,
          scheduledFor: new Date(scheduledFor).toISOString(),
        }),
      });
      toast({ title: 'Collection scheduled', variant: 'success' });
      setSchedulingItem(null);
      load();
    } catch (err) {
      toast({
        title: 'Scheduling failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    const token = getAccessToken();
    const res = await fetch(`${API_BASE}/uploads/image?purpose=COLLECTION_EVIDENCE`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
      body: formData,
    });
    if (res.ok) {
      const data = (await res.json()) as { url: string };
      setEvidencePhotoUrl(data.url);
      toast({ title: 'Evidence photo uploaded', variant: 'success' });
    } else {
      toast({ title: 'Photo upload failed', variant: 'error' });
    }
  };

  const handleSubmitEvidence = async () => {
    if (!evidenceItem) return;
    try {
      await apiFetch(`/collections/${evidenceItem.id}/evidence`, {
        method: 'POST',
        body: JSON.stringify({
          actualWeightKg: Number(actualWeightKg),
          destinationFacility,
          disposalMethod,
          evidencePhotoUrl: evidencePhotoUrl ?? undefined,
          notes: notes.trim() || undefined,
        }),
      });
      toast({
        title: 'Collection evidence submitted',
        description: 'Awaiting administrator verification.',
        variant: 'success',
      });
      setEvidenceItem(null);
      setEvidencePhotoUrl(null);
      setNotes('');
      load();
    } catch (err) {
      toast({
        title: 'Submission failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="partner">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Active Collections</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Schedule accepted pickups and record physically weighed quantities & facility evidence.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-44 w-full" />
        ) : items.length === 0 ? (
          <EmptyState
            title="No active collections"
            description="Accept pending assignments to schedule pickups and record collection weights."
          />
        ) : (
          <div className="space-y-4">
            {items.map((a) => (
              <Card key={a.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.status === CollectionStatus.COLLECTED ? 'emerald' : 'amber'}>
                        {a.status}
                      </Badge>
                      <span className="text-xs text-ink-muted">{a.institution.name}</span>
                    </div>
                    <h3 className="mt-1.5 font-semibold text-ink">{a.locationText}</h3>
                    <p className="text-xs text-ink-secondary">
                      {PLASTIC_CATEGORY_LABELS[a.wasteCategory]} · Est. {a.estimatedWeightKg} kg
                      {a.scheduledFor ? ` · Scheduled: ${formatLocalDateTime(a.scheduledFor)}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {a.status !== CollectionStatus.COLLECTED && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSchedulingItem(a);
                          setScheduledFor(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
                        }}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Schedule Pickup
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        setEvidenceItem(a);
                        setActualWeightKg(String(a.estimatedWeightKg));
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {a.status === CollectionStatus.COLLECTED ? 'Update Evidence' : 'Submit Collection Evidence'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(schedulingItem)}
        onClose={() => setSchedulingItem(null)}
        title="Schedule Pickup Window"
      >
        <div className="space-y-4">
          <Input
            type="datetime-local"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSchedulingItem(null)}>
              Cancel
            </Button>
            <Button onClick={handleSchedule}>Confirm Schedule</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(evidenceItem)}
        onClose={() => setEvidenceItem(null)}
        title="Record Physically Collected Waste"
        description="Enter actual weighed mass at pickup or Material Recovery Facility."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Actual Weight (kg) *</label>
            <Input
              type="number"
              step="0.1"
              min="0.1"
              value={actualWeightKg}
              onChange={(e) => setActualWeightKg(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Destination Facility *</label>
            <Input
              value={destinationFacility}
              onChange={(e) => setDestinationFacility(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Disposal / Processing Method *</label>
            <Input value={disposalMethod} onChange={(e) => setDisposalMethod(e.target.value)} />
          </div>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-surface-border px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted">
              <Camera className="h-4 w-4 text-emerald-700" />
              {evidencePhotoUrl ? 'Evidence Photo Attached ✓' : 'Upload Weighbridge / Pickup Photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Notes</label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEvidenceItem(null)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitEvidence}>Submit Evidence</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
