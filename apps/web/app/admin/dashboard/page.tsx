'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { UserRole } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { apiDownload, apiFetch } from '@/services/api-client';
import { formatWeight } from '@/lib/utils';

export interface InstitutionAnalyticsPayload {
  institution: { id: string; name: string; city: string; state: string } | null;
  kpis: {
    totalRegisteredUsers: number;
    activeUsersInPeriod: number;
    estimatedConsumptionItems: { value: number };
    estimatedPlasticWasteGrams: { value: number };
    verifiedCollectedWasteKg: { value: number };
    verifiedCollectionsCount: number;
    pendingCollectionsCount: number;
    reusableAdoptionsCount: number;
    totalWasteReports: number;
    resolvedWasteReports: number;
    activeChallengesCount: number;
  };
  charts: {
    dailyTrends: Array<{ date: string; itemCount: number; weightGrams: number }>;
    categoryBreakdown: Array<{ label: string; itemCount: number; totalWeightGrams: number; percentage: number }>;
    departmentBreakdown: Array<{ id: string; name: string; members: number; itemCount: number; weightGrams: number }>;
    reportStatusBreakdown: Array<{ status: string; count: number }>;
  };
  hotspots: Array<{
    id: string;
    category: string;
    latitude: number;
    longitude: number;
    addressText: string | null;
    status: string;
  }>;
}

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [days, setDays] = useState(30);
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedInstId, setSelectedInstId] = useState('');
  const [data, setData] = useState<InstitutionAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === UserRole.SUPER_ADMIN) {
      apiFetch<Array<{ id: string; name: string }>>('/institutions')
        .then(setInstitutions)
        .catch(() => {});
    }
  }, [user?.role]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ days: String(days) });
      if (selectedInstId) qs.set('institutionId', selectedInstId);
      const res = await apiFetch<InstitutionAnalyticsPayload>(`/admin/dashboard?${qs}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [days, selectedInstId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = async (type: 'csv' | 'pdf') => {
    try {
      await apiDownload(
        `/analytics/export/${type}?days=${days}`,
        `ecotrack-report-${days}d.${type}`,
      );
      toast({ title: `${type.toUpperCase()} report downloaded`, variant: 'success' });
    } catch {
      toast({ title: 'Export failed', variant: 'error' });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-surface-border bg-white p-6 sm:flex-row sm:items-center">
          <div>
            <Badge tone="emerald">Institution Control Center</Badge>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
              {data?.institution?.name ?? 'Institutional Dashboard'}
            </h1>
            <p className="text-sm text-ink-muted">
              {data?.institution ? `${data.institution.city}, ${data.institution.state}` : 'Tenant-isolated sustainability metrics'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user?.role === UserRole.SUPER_ADMIN && institutions.length > 0 && (
              <Select
                className="h-8 w-56 text-xs"
                value={selectedInstId || data?.institution?.id || ''}
                onChange={(e) => setSelectedInstId(e.target.value)}
              >
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </Select>
            )}
            {[7, 30, 90].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={days === d ? 'primary' : 'outline'}
                onClick={() => setDays(d)}
              >
                {d}d
              </Button>
            ))}
            <Button size="sm" variant="outline" onClick={() => handleExport('csv')}>
              <FileSpreadsheet className="h-4 w-4" />
              CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleExport('pdf')}>
              <FileText className="h-4 w-4" />
              PDF
            </Button>
          </div>
        </div>

        {loading || !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-ink-muted">Users (Active / Total)</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                    {data.kpis.activeUsersInPeriod} / {data.kpis.totalRegisteredUsers}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {data.kpis.reusableAdoptionsCount} reusable adoptions
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-ink-muted">Estimated Plastic ({days}d)</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                    {formatWeight(data.kpis.estimatedPlasticWasteGrams.value)}
                  </p>
                  <p className="mt-1 text-[11px] text-amber-700">
                    {data.kpis.estimatedConsumptionItems.value} logged items [ESTIMATED]
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-ink-muted">Verified Collected Waste</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
                    {data.kpis.verifiedCollectedWasteKg.value} kg
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700">
                    {data.kpis.verifiedCollectionsCount} verified · {data.kpis.pendingCollectionsCount} active
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-ink-muted">Waste Reports & Challenges</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                    {data.kpis.resolvedWasteReports} / {data.kpis.totalWasteReports} resolved
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">
                    {data.kpis.activeChallengesCount} active challenges
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Campus Consumption Trend ({days}d)</CardTitle>
                  <CardDescription>Aggregated daily estimated plastic mass</CardDescription>
                </CardHeader>
                <CardContent className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.charts.dailyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} />
                      <YAxis tick={{ fontSize: 11 }} unit="g" />
                      <Tooltip formatter={(v: number) => [`${v} g`, 'Estimated Plastic']} />
                      <Area type="monotone" dataKey="weightGrams" stroke="#059669" fill="#D1FAE5" />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Department Comparison</CardTitle>
                  <CardDescription>Estimated plastic weight logged by department</CardDescription>
                </CardHeader>
                <CardContent className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.departmentBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.split(' ')[0]} />
                      <YAxis tick={{ fontSize: 11 }} unit="g" />
                      <Tooltip formatter={(v: number) => [`${v} g`, 'Weight']} />
                      <Bar dataKey="weightGrams" fill="#047857" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Recent Waste Reporting Hotspots</CardTitle>
                  <Link href="/admin/reports" className="text-xs font-semibold text-emerald-700 hover:underline">
                    Manage Reports →
                  </Link>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.hotspots.slice(0, 5).map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg border border-surface-border p-3 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{h.addressText ?? `${h.latitude}, ${h.longitude}`}</p>
                        <p className="text-ink-muted">{h.category}</p>
                      </div>
                      <Badge tone={h.status === 'RESOLVED' ? 'emerald' : 'amber'}>{h.status}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Quick Administrative Actions</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3">
                  <Link href="/admin/reports" className="rounded-xl border border-surface-border p-4 text-sm font-medium hover:bg-emerald-50">
                    Verify Waste Reports
                  </Link>
                  <Link href="/admin/collections" className="rounded-xl border border-surface-border p-4 text-sm font-medium hover:bg-emerald-50">
                    Assign & Verify Pickups
                  </Link>
                  <Link href="/admin/products" className="rounded-xl border border-surface-border p-4 text-sm font-medium hover:bg-emerald-50">
                    Configure Product Weights
                  </Link>
                  <Link href="/admin/settings" className="rounded-xl border border-surface-border p-4 text-sm font-medium hover:bg-emerald-50">
                    Send Announcement / Audit
                  </Link>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
