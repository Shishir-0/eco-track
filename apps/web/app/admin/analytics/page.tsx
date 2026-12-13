'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/states';
import { apiDownload, apiFetch } from '@/services/api-client';
import type { InstitutionAnalyticsPayload } from '../dashboard/page';

interface HotspotCluster {
  latitude: number;
  longitude: number;
  reportCount: number;
  activeCount: number;
}

export default function AdminAnalyticsPage() {
  const [days, setDays] = useState('30');
  const [departmentId, setDepartmentId] = useState('');
  const [data, setData] = useState<InstitutionAnalyticsPayload | null>(null);
  const [hotspots, setHotspots] = useState<HotspotCluster[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ days });
      if (departmentId) qs.set('departmentId', departmentId);
      const [instRes, spotRes] = await Promise.all([
        apiFetch<InstitutionAnalyticsPayload>(`/analytics/institution?${qs}`),
        apiFetch<HotspotCluster[]>('/waste-reports/hotspots'),
      ]);
      setData(instRes);
      setHotspots(spotRes);
    } finally {
      setLoading(false);
    }
  }, [days, departmentId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Environmental Analytics & Hotspots
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Filter by reporting window or department, inspect PostGIS hotspots, and export data.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select className="w-32" value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>
            {data && (
              <Select
                className="w-48"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">All Departments</option>
                {data.charts.departmentBreakdown.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            )}
            <Button
              variant="outline"
              onClick={() => apiDownload(`/analytics/export/csv?days=${days}`, `ecotrack-${days}d.csv`)}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => apiDownload(`/analytics/export/pdf?days=${days}`, `ecotrack-${days}d.pdf`)}
            >
              <FileText className="h-4 w-4" />
              Export PDF
            </Button>
          </div>
        </div>

        {loading || !data ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Category Breakdown (Grams)</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.categoryBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.split(' ')[0]} />
                    <YAxis tick={{ fontSize: 11 }} unit="g" />
                    <Tooltip />
                    <Bar dataKey="totalWeightGrams" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Geospatial Litter Hotspot Clusters</CardTitle>
              </CardHeader>
              <CardContent>
                {hotspots.length === 0 ? (
                  <p className="text-sm text-ink-muted">No hotspot clusters recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {hotspots.map((s, idx) => (
                      <div
                        key={`${s.latitude}-${s.longitude}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-surface-border p-3 text-xs"
                      >
                        <span className="font-mono text-ink">
                          {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
                        </span>
                        <span className="text-ink-secondary">
                          {s.reportCount} reports ({s.activeCount} active)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
