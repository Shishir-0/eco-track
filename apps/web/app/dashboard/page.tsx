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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  PackagePlus,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { apiFetch } from '@/services/api-client';
import { formatLocalDateTime, formatWeight } from '@/lib/utils';

interface DashboardPayload {
  profile: {
    name: string;
    institutionName: string | null;
    departmentName: string | null;
    sustainabilityLevel: string;
    loggedToday: boolean;
    currentStreak: number;
    longestStreak: number;
    sustainabilityPoints: number;
    achievementsCount: number;
  };
  metrics: {
    totalItemsConsumed: { value: number; reportingPeriod: string };
    estimatedPlasticWeightGrams: { value: number; reportingPeriod: string };
    weeklyWeightGrams: { value: number };
    previousWeekWeightGrams: number;
    estimatedPlasticAvoided: { value: number | null };
    plasticReductionPercentage: { value: number | null };
    adoptedAlternativesCount: { value: number };
    wasteReportsSubmitted: number;
  };
  goal: {
    targetWeightGrams: number;
    currentWeightGrams: number;
    withinTarget: boolean;
    progressPct: number | null;
  } | null;
  charts: {
    dailyTrends: Array<{ date: string; itemCount: number; weightGrams: number }>;
    categoryBreakdown: Array<{
      category: string;
      label: string;
      itemCount: number;
      totalWeightGrams: number;
      percentage: number;
    }>;
  };
  disclaimer: string;
}

interface RecommendationPayload {
  recommendations: Array<{
    alternative: { id: string; name: string; targetCategory: string; environmentalBenefit: string };
    reason: string;
  }>;
}

interface ActivityItem {
  id: string;
  type: string;
  title: string;
  subtitle: string;
  timestamp: string;
}

const CHART_COLORS = ['#059669', '#10B981', '#34D399', '#166534', '#6EE7B7', '#047857'];

export default function UserDashboardPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [recs, setRecs] = useState<RecommendationPayload['recommendations']>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, recRes, actRes] = await Promise.all([
        apiFetch<DashboardPayload>(`/analytics/user?days=${days}`),
        apiFetch<RecommendationPayload>('/alternatives/recommendations'),
        apiFetch<ActivityItem[]>('/users/me/activity'),
      ]);
      setData(dash);
      setRecs(recRes.recommendations.slice(0, 3));
      setActivity(actRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard analytics');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-surface-border bg-white p-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="emerald">{data?.profile.sustainabilityLevel ?? 'Eco Starter'}</Badge>
              {data?.profile.loggedToday ? (
                <Badge tone="emerald">Logged today</Badge>
              ) : (
                <Badge tone="amber">No log today yet</Badge>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
              Welcome back, {data?.profile.name ?? 'Tracker'}
            </h1>
            <p className="text-sm text-ink-muted">
              {data?.profile.institutionName ?? 'Independent Member'}
              {data?.profile.departmentName ? ` · ${data.profile.departmentName}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
            <Link href="/dashboard/tracker">
              <Button size="sm">
                <PackagePlus className="h-4 w-4" />
                Log Plastic
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}{' '}
            <button type="button" onClick={loadData} className="font-semibold underline">
              Retry
            </button>
          </div>
        )}

        {/* Key Metrics */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        ) : data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-ink-muted">Items Consumed ({days}d)</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                  {data.metrics.totalItemsConsumed.value}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">Logged plastic entries</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-ink-muted">Estimated Weight ({days}d)</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                  {formatWeight(data.metrics.estimatedPlasticWeightGrams.value)}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">Standardized estimate</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-ink-muted">Plastic Avoided (7d)</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
                  {data.metrics.estimatedPlasticAvoided.value !== null
                    ? formatWeight(data.metrics.estimatedPlasticAvoided.value)
                    : 'No baseline'}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">vs. weekly baseline</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-ink-muted">Reduction Rate (7d)</p>
                <p className="mt-2 flex items-center gap-1.5 text-2xl font-bold tabular-nums text-ink">
                  <TrendingDown className="h-5 w-5 text-emerald-600" />
                  {data.metrics.plasticReductionPercentage.value !== null
                    ? `${data.metrics.plasticReductionPercentage.value}%`
                    : '—'}
                </p>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Prev week: {formatWeight(data.metrics.previousWeekWeightGrams)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-medium text-ink-muted">Sustainability Points</p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
                  {data.profile.sustainabilityPoints}
                </p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-muted">
                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                  {data.profile.currentStreak}-day streak · {data.profile.achievementsCount} badges
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {/* Charts Row */}
        {!loading && data && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Daily Consumption Trend (Estimated Grams)</CardTitle>
                <CardDescription>
                  Computed via W = Σ(Qi × Mi) over the last {days} days
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.charts.dailyTrends.every((t) => t.weightGrams === 0) ? (
                  <EmptyState
                    title="No consumption logs in this period"
                    description="Log your first single-use plastic item to unlock trend analytics."
                    action={
                      <Link href="/dashboard/tracker">
                        <Button size="sm">Log Plastic Item</Button>
                      </Link>
                    }
                  />
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.charts.dailyTrends}>
                        <defs>
                          <linearGradient id="ecoFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 11, fill: '#64746B' }}
                          tickFormatter={(v: string) => v.slice(5)}
                        />
                        <YAxis tick={{ fontSize: 11, fill: '#64746B' }} unit="g" />
                        <Tooltip
                          formatter={(val: number) => [`${val} g`, 'Estimated Plastic']}
                        />
                        <Area
                          type="monotone"
                          dataKey="weightGrams"
                          stroke="#059669"
                          strokeWidth={2}
                          fill="url(#ecoFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Category Composition</CardTitle>
                <CardDescription>Share of plastic mass by category</CardDescription>
              </CardHeader>
              <CardContent>
                {data.charts.categoryBreakdown.length === 0 ? (
                  <EmptyState
                    title="No category data yet"
                    description="Categories appear automatically as you log items."
                  />
                ) : (
                  <>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.charts.categoryBreakdown}
                            dataKey="totalWeightGrams"
                            nameKey="label"
                            innerRadius={45}
                            outerRadius={75}
                            paddingAngle={3}
                          >
                            {data.charts.categoryBreakdown.map((entry, idx) => (
                              <Cell
                                key={entry.category}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val: number) => [`${val} g`, 'Weight']} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {data.charts.categoryBreakdown.slice(0, 4).map((c, idx) => (
                        <div key={c.category} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 text-ink-secondary">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                            />
                            {c.label}
                          </span>
                          <span className="font-semibold tabular-nums text-ink">{c.percentage}%</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Goal + Category Bar + Recommendations + Recent Activity */}
        {!loading && data && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Goal & Bar Chart */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Weekly Sustainability Target</CardTitle>
                  <CardDescription>
                    Current week vs. your configured ceiling
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.goal ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-ink-secondary">
                          {formatWeight(data.goal.currentWeightGrams)} /{' '}
                          {formatWeight(data.goal.targetWeightGrams)} cap
                        </span>
                        <Badge tone={data.goal.withinTarget ? 'emerald' : 'amber'}>
                          {data.goal.withinTarget ? 'On Track' : 'Above Target'}
                        </Badge>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${
                            data.goal.withinTarget ? 'bg-emerald-600' : 'bg-amber-500'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              data.goal.targetWeightGrams > 0
                                ? (data.goal.currentWeightGrams / data.goal.targetWeightGrams) * 100
                                : 0,
                            )}%`,
                          }}
                        />
                      </div>
                      <p className="text-xs text-ink-muted">
                        Streak: {data.profile.currentStreak} days (Best: {data.profile.longestStreak} days)
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-ink-muted">
                      No active target set. Visit{' '}
                      <Link href="/onboarding" className="text-emerald-700 underline">
                        onboarding setup
                      </Link>{' '}
                      to configure a weekly target.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Category Weight Comparison</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.charts.categoryBreakdown.length === 0 ? (
                    <p className="text-xs text-ink-muted">No category logs available.</p>
                  ) : (
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.charts.categoryBreakdown.slice(0, 5)}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 10, fill: '#64746B' }}
                            tickFormatter={(v: string) => v.split(' ')[0]}
                          />
                          <YAxis tick={{ fontSize: 10, fill: '#64746B' }} />
                          <Tooltip formatter={(val: number) => [`${val} g`, 'Weight']} />
                          <Bar dataKey="totalWeightGrams" fill="#059669" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recommended Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  Recommended Alternatives
                </CardTitle>
                <CardDescription>Ranked from your logged plastic categories</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {recs.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    You have adopted all top recommended alternatives!
                  </p>
                ) : (
                  recs.map((r) => (
                    <div
                      key={r.alternative.id}
                      className="rounded-lg border border-surface-border bg-surface-canvas p-3.5"
                    >
                      <p className="text-sm font-semibold text-ink">{r.alternative.name}</p>
                      <p className="mt-1 text-xs text-emerald-800">{r.reason}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {r.alternative.environmentalBenefit}
                      </p>
                    </div>
                  ))
                )}
                <Link
                  href="/dashboard/alternatives"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Explore & adopt alternatives
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-emerald-600" />
                  Recent Activity
                </CardTitle>
                <CardDescription>Latest logs, reports, and milestones</CardDescription>
              </CardHeader>
              <CardContent>
                {activity.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    No activity recorded yet. Start by logging plastic items or joining a challenge.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activity.slice(0, 6).map((item) => (
                      <div key={item.id} className="flex items-start gap-3 border-b border-surface-border pb-2.5 last:border-0">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-ink">{item.title}</p>
                          <p className="text-xs text-ink-secondary">{item.subtitle}</p>
                          <p className="text-[10px] text-ink-muted">
                            {formatLocalDateTime(item.timestamp)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {data?.disclaimer && (
          <p className="text-xs text-ink-muted">{data.disclaimer}</p>
        )}
      </div>
    </AppShell>
  );
}
