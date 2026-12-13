'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Crosshair, MapPin, Send } from 'lucide-react';
import {
  PLASTIC_CATEGORY_LABELS,
  PlasticCategory,
  WasteReportDTO,
  WasteReportStatus,
} from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError, getAccessToken, resolveApiMediaUrl } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export default function ReportWastePage() {
  const { toast } = useToast();
  const [reports, setReports] = useState<WasteReportDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<PlasticCategory>(PlasticCategory.BOTTLES);
  const [description, setDescription] = useState('');
  const [addressText, setAddressText] = useState('');
  const [latitude, setLatitude] = useState('12.9716');
  const [longitude, setLongitude] = useState('77.5946');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: WasteReportDTO[] }>('/waste-reports?limit=25');
      setReports(res.items);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleUseGeolocation = () => {
    if (!navigator.geolocation) {
      toast({ title: 'Geolocation unavailable in this browser', variant: 'error' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        toast({ title: 'Location captured', variant: 'success' });
      },
      (err) => {
        toast({
          title: 'Location permission denied or unavailable',
          description: err.message,
          variant: 'error',
        });
      },
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/uploads/image?purpose=WASTE_REPORT`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Upload failed');
      }
      const data = (await res.json()) as { url: string };
      setPhotoUrl(data.url);
      toast({ title: 'Photo uploaded', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: err instanceof Error ? err.message : 'Unable to upload image',
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    // Map localized campus grid centered around 12.9716, 77.5946
    const lat = 12.976 - relY * 0.01;
    const lng = 77.590 + relX * 0.01;
    setLatitude(lat.toFixed(6));
    setLongitude(lng.toFixed(6));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 5) {
      toast({ title: 'Provide a clear description (min 5 chars)', variant: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/waste-reports', {
        method: 'POST',
        body: JSON.stringify({
          category,
          description: description.trim(),
          addressText: addressText.trim() || undefined,
          latitude: Number(latitude),
          longitude: Number(longitude),
          photoUrl: photoUrl ?? undefined,
          reportedAt: new Date().toISOString(),
        }),
      });
      toast({
        title: 'Waste report submitted',
        description: 'Campus sustainability administrators have been notified.',
        variant: 'success',
      });
      setDescription('');
      setAddressText('');
      setPhotoUrl(null);
      loadReports();
    } catch (err) {
      toast({
        title: 'Submission blocked',
        description: err instanceof ApiError ? err.message : 'Unable to submit report',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelReport = async (id: string) => {
    try {
      await apiFetch(`/waste-reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: WasteReportStatus.CANCELLED }),
      });
      toast({ title: 'Report cancelled', variant: 'success' });
      loadReports();
    } catch (err) {
      toast({
        title: 'Cannot cancel report',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const statusTone = (status: WasteReportStatus) => {
    if (status === WasteReportStatus.RESOLVED || status === WasteReportStatus.APPROVED) return 'emerald';
    if (status === WasteReportStatus.REJECTED || status === WasteReportStatus.CANCELLED) return 'red';
    return 'amber';
  };

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Report Plastic Littering</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Pin litter locations with photo evidence. PostGIS spatial checks prevent duplicate reports within 35 meters.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Submit Geotagged Litter Report</CardTitle>
              <CardDescription>
                Use GPS with permission, click the campus coordinate grid, or type coordinates manually.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">Waste Category</label>
                    <Select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as PlasticCategory)}
                    >
                      {Object.entries(PLASTIC_CATEGORY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">Landmark / Location Name</label>
                    <Input
                      value={addressText}
                      onChange={(e) => setAddressText(e.target.value)}
                      placeholder="e.g., Library North Gate"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">Description *</label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the plastic waste accumulation and bin status..."
                  />
                </div>

                {/* Coordinates + Geolocation + Interactive Campus Map Picker */}
                <div className="space-y-2 rounded-xl border border-surface-border bg-surface-canvas p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">Location Pin</span>
                    <Button type="button" size="sm" variant="outline" onClick={handleUseGeolocation}>
                      <Crosshair className="h-3.5 w-3.5" />
                      Use Current Location
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      aria-label="Latitude"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                      placeholder="Latitude"
                    />
                    <Input
                      aria-label="Longitude"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                      placeholder="Longitude"
                    />
                  </div>

                  <div
                    onClick={handleMapClick}
                    className="relative mt-2 h-36 w-full cursor-crosshair overflow-hidden rounded-lg border border-emerald-200 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:16px_16px] bg-emerald-50/40"
                    title="Click anywhere on map grid to place pin"
                  >
                    <span className="absolute left-2 top-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                      Click map grid to set coordinates
                    </span>
                    <div
                      className="absolute flex -translate-x-1/2 -translate-y-full items-center text-emerald-700"
                      style={{
                        left: `${Math.min(95, Math.max(5, ((Number(longitude) - 77.59) / 0.01) * 100))}%`,
                        top: `${Math.min(95, Math.max(15, ((12.976 - Number(latitude)) / 0.01) * 100))}%`,
                      }}
                    >
                      <MapPin className="h-6 w-6 fill-emerald-600 text-white" />
                    </div>
                  </div>
                </div>

                {/* Photo Upload */}
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-surface-border bg-white px-4 py-2 text-xs font-medium text-ink hover:bg-surface-muted">
                    <Camera className="h-4 w-4 text-emerald-700" />
                    {uploading ? 'Uploading...' : 'Attach Photograph (JPEG/PNG/WebP)'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handlePhotoUpload}
                      disabled={uploading}
                    />
                  </label>
                  {photoUrl && (
                    <span className="text-xs font-medium text-emerald-700">
                      Image attached ✓
                    </span>
                  )}
                </div>

                {photoUrl && (
                  <img
                    src={resolveApiMediaUrl(photoUrl) ?? ''}
                    alt="Uploaded waste evidence preview"
                    className="h-36 w-auto rounded-lg border border-surface-border object-cover"
                  />
                )}

                <Button type="submit" loading={submitting} className="w-full sm:w-auto">
                  <Send className="h-4 w-4" />
                  Submit Waste Report
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* User's Submitted Reports */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Your Submitted Reports</CardTitle>
              <CardDescription>Track verification and cleanup status</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : reports.length === 0 ? (
                <EmptyState
                  title="No waste reports yet"
                  description="Submit your first litter report to help direct campus cleanup teams."
                />
              ) : (
                <div className="space-y-3">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-xl border border-surface-border bg-surface-canvas p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={statusTone(rep.status)}>
                          {rep.status.replace(/_/g, ' ')}
                        </Badge>
                        <span className="text-[11px] text-ink-muted">
                          {formatLocalDateTime(rep.reportedAt)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-semibold text-ink">
                        {PLASTIC_CATEGORY_LABELS[rep.category]}
                      </p>
                      <p className="mt-1 text-xs text-ink-secondary">{rep.description}</p>
                      {rep.addressText && (
                        <p className="mt-1 text-[11px] text-ink-muted">📍 {rep.addressText}</p>
                      )}
                      {rep.reviewNotes && (
                        <p className="mt-2 rounded bg-white p-2 text-[11px] text-emerald-900">
                          Admin Note: {rep.reviewNotes}
                        </p>
                      )}
                      {(rep.status === WasteReportStatus.SUBMITTED ||
                        rep.status === WasteReportStatus.UNDER_REVIEW) && (
                        <button
                          type="button"
                          onClick={() => handleCancelReport(rep.id)}
                          className="mt-2 text-xs font-medium text-red-700 hover:underline"
                        >
                          Cancel Report
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
