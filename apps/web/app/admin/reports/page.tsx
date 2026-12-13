'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Truck, XCircle } from 'lucide-react';
import {
  PLASTIC_CATEGORY_LABELS,
  PlasticCategory,
  WasteReportStatus,
} from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError, resolveApiMediaUrl } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';

interface AdminReport {
  id: string;
  category: PlasticCategory;
  description: string;
  photoUrl: string | null;
  latitude: number;
  longitude: number;
  addressText: string | null;
  reportedAt: string;
  status: WasteReportStatus;
  reviewNotes: string | null;
  reporter: { firstName: string; lastName: string; email: string };
}

interface PartnerOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export default function AdminReportsPage() {
  const { toast } = useToast();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [partners, setPartners] = useState<PartnerOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [assignModal, setAssignModal] = useState<AdminReport | null>(null);
  const [partnerId, setPartnerId] = useState('');
  const [estWeightKg, setEstWeightKg] = useState('10');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, partRes] = await Promise.all([
        apiFetch<AdminReport[]>('/admin/reports'),
        apiFetch<PartnerOption[]>('/collections/partners'),
      ]);
      setReports(repRes);
      setPartners(partRes);
      if (partRes.length > 0 && !partnerId) setPartnerId(partRes[0].id);
    } finally {
      setLoading(false);
    }
  }, [partnerId]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: WasteReportStatus, reviewNotes: string) => {
    try {
      await apiFetch(`/waste-reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reviewNotes }),
      });
      toast({ title: `Report ${status.toLowerCase()}`, variant: 'success' });
      load();
    } catch (err) {
      toast({
        title: 'Status update failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleAssignCollection = async () => {
    if (!assignModal || !partnerId) return;
    try {
      await apiFetch('/collections', {
        method: 'POST',
        body: JSON.stringify({
          partnerId,
          wasteReportId: assignModal.id,
          wasteCategory: assignModal.category,
          estimatedWeightKg: Number(estWeightKg) || 10,
          locationText:
            assignModal.addressText ||
            `Lat ${assignModal.latitude.toFixed(4)}, Lng ${assignModal.longitude.toFixed(4)}`,
          latitude: assignModal.latitude,
          longitude: assignModal.longitude,
        }),
      });
      toast({
        title: 'Collection partner assigned',
        description: 'Partner notified and report updated to ASSIGNED.',
        variant: 'success',
      });
      setAssignModal(null);
      load();
    } catch (err) {
      toast({
        title: 'Assignment failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Waste Report Verification & Dispatch
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Verify citizen plastic litter reports and dispatch waste management partners.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-44 w-full" />
        ) : reports.length === 0 ? (
          <EmptyState
            title="No waste reports submitted"
            description="Reports submitted within your institution will appear here."
          />
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <Card key={rep.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          rep.status === WasteReportStatus.RESOLVED ||
                          rep.status === WasteReportStatus.APPROVED
                            ? 'emerald'
                            : rep.status === WasteReportStatus.REJECTED
                              ? 'red'
                              : 'amber'
                        }
                      >
                        {rep.status}
                      </Badge>
                      <Badge>{PLASTIC_CATEGORY_LABELS[rep.category]}</Badge>
                      <span className="text-xs text-ink-muted">
                        By {rep.reporter.firstName} {rep.reporter.lastName} ·{' '}
                        {formatLocalDateTime(rep.reportedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-ink">{rep.description}</p>
                    <p className="text-xs text-ink-muted">
                      📍 {rep.addressText ?? 'Coordinates'} ({rep.latitude.toFixed(5)},{' '}
                      {rep.longitude.toFixed(5)})
                    </p>
                    {rep.photoUrl && (
                      <img
                        src={resolveApiMediaUrl(rep.photoUrl) ?? ''}
                        alt="Submitted litter evidence"
                        className="mt-2 h-28 w-auto rounded-lg border border-surface-border object-cover"
                      />
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-start gap-2">
                    {rep.status === WasteReportStatus.SUBMITTED && (
                      <>
                        <Button
                          size="sm"
                          onClick={() =>
                            updateStatus(
                              rep.id,
                              WasteReportStatus.APPROVED,
                              'Verified by institution administrator.',
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verify & Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateStatus(
                              rep.id,
                              WasteReportStatus.REJECTED,
                              'Insufficient evidence or duplicate report.',
                            )
                          }
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </>
                    )}
                    {rep.status === WasteReportStatus.APPROVED && (
                      <Button size="sm" onClick={() => setAssignModal(rep)}>
                        <Truck className="h-3.5 w-3.5" />
                        Assign Collection Partner
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(assignModal)}
        onClose={() => setAssignModal(null)}
        title="Dispatch Collection Partner"
        description={assignModal?.addressText ?? assignModal?.description}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Select Waste Partner</label>
            <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName} ({p.email})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Estimated Weight (kg)</label>
            <Input
              type="number"
              step="0.5"
              min="0.5"
              value={estWeightKg}
              onChange={(e) => setEstWeightKg(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAssignModal(null)}>
              Cancel
            </Button>
            <Button onClick={handleAssignCollection}>Dispatch Assignment</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
