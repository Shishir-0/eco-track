'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CollectionStatus, PLASTIC_CATEGORY_LABELS } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import type { PartnerAssignment } from '../dashboard/page';

export default function PartnerAssignmentsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<PartnerAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [rejecting, setRejecting] = useState<PartnerAssignment | null>(null);
  const [reason, setReason] = useState('');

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

  const updateStatus = async (id: string, status: CollectionStatus, reasonOrNotes?: string) => {
    try {
      await apiFetch(`/collections/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reasonOrNotes }),
      });
      toast({ title: `Assignment marked ${status}`, variant: 'success' });
      setRejecting(null);
      setReason('');
      load();
    } catch (err) {
      toast({
        title: 'Action failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="partner">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Incoming Assignments</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Accept eligible collection dispatches or decline with a reason.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : items.length === 0 ? (
          <EmptyState
            title="No assignments found"
            description="Pending and accepted assignments will appear here."
          />
        ) : (
          <div className="space-y-3">
            {items.map((a) => (
              <Card key={a.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.status === CollectionStatus.PENDING ? 'amber' : 'emerald'}>
                        {a.status}
                      </Badge>
                      <span className="text-xs text-ink-muted">{a.institution.name}</span>
                    </div>
                    <h3 className="mt-1.5 font-semibold text-ink">{a.locationText}</h3>
                    <p className="text-xs text-ink-secondary">
                      Category: {PLASTIC_CATEGORY_LABELS[a.wasteCategory]} · Estimated Weight:{' '}
                      {a.estimatedWeightKg} kg
                    </p>
                  </div>

                  {a.status === CollectionStatus.PENDING && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => updateStatus(a.id, CollectionStatus.ACCEPTED)}
                      >
                        Accept Assignment
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setRejecting(a)}
                      >
                        Decline
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="Decline Collection Assignment"
      >
        <div className="space-y-4">
          <Input
            placeholder="Reason (e.g., vehicle capacity unavailable)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                rejecting && updateStatus(rejecting.id, CollectionStatus.REJECTED, reason)
              }
            >
              Confirm Decline
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
