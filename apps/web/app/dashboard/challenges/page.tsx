'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Flame, Trophy } from 'lucide-react';
import { ChallengeDTO } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDate } from '@/lib/utils';

interface ChallengeWithParticipation extends ChallengeDTO {
  userParticipation: {
    id: string;
    progressCount: number;
    status: string;
    pointsAwarded: number;
  } | null;
}

interface AchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  pointsBonus: number;
  unlocked: boolean;
  awardedAt: string | null;
}

interface LeaderboardsPayload {
  individuals: Array<{ rank: number; id: string; name: string; department: string | null; points: number; streak: number }>;
  departments: Array<{ rank: number; id: string; name: string; memberCount: number; totalPoints: number }>;
  institutions: Array<{ rank: number; id: string; name: string; city: string; totalPoints: number }>;
}

export default function ChallengesPage() {
  const { toast } = useToast();
  const [challenges, setChallenges] = useState<ChallengeWithParticipation[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [leaderboards, setLeaderboards] = useState<LeaderboardsPayload | null>(null);
  const [tab, setTab] = useState<'individuals' | 'departments' | 'institutions'>('individuals');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ch, ach, lb] = await Promise.all([
        apiFetch<ChallengeWithParticipation[]>('/challenges'),
        apiFetch<AchievementItem[]>('/achievements'),
        apiFetch<LeaderboardsPayload>('/challenges/leaderboard'),
      ]);
      setChallenges(ch);
      setAchievements(ach);
      setLeaderboards(lb);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleJoin = async (id: string) => {
    try {
      await apiFetch(`/challenges/${id}/join`, { method: 'POST' });
      toast({ title: 'Joined challenge!', variant: 'success' });
      loadAll();
    } catch (err) {
      toast({
        title: 'Could not join challenge',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleProgress = async (id: string) => {
    try {
      await apiFetch(`/challenges/${id}/progress`, {
        method: 'POST',
        body: JSON.stringify({ increment: 1 }),
      });
      toast({ title: 'Progress recorded!', variant: 'success' });
      loadAll();
    } catch (err) {
      toast({
        title: 'Progress check',
        description: err instanceof ApiError ? err.message : 'Unable to record progress',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Sustainability Challenges & Rewards
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Points and achievement badges are verified strictly by backend rules to keep leaderboards fair.
          </p>
        </div>

        {/* Challenges Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {challenges.map((ch) => {
              const part = ch.userParticipation;
              const pct = part
                ? Math.min(100, Math.round((part.progressCount / ch.targetCount) * 100))
                : 0;

              return (
                <Card key={ch.id}>
                  <CardContent className="flex h-full flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="emerald">{ch.frequency}</Badge>
                        <span className="text-xs font-semibold text-emerald-700">
                          +{ch.pointsReward} pts
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-ink">{ch.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                        {ch.description}
                      </p>
                      <p className="mt-2 text-[11px] text-ink-muted">
                        Target: {ch.targetCount} · Ends {formatLocalDate(ch.endsAt)}
                      </p>
                    </div>

                    <div className="mt-4 space-y-3">
                      {part && (
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-ink-secondary">
                              Progress: {part.progressCount} / {ch.targetCount}
                            </span>
                            <span className="font-semibold text-emerald-700">{pct}%</span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {!part ? (
                        <Button size="sm" className="w-full" onClick={() => handleJoin(ch.id)}>
                          Join Challenge
                        </Button>
                      ) : part.status === 'COMPLETED' ? (
                        <Badge tone="emerald">
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Completed (+{part.pointsAwarded} pts)
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full"
                          onClick={() => handleProgress(ch.id)}
                        >
                          Record Check-In (+1)
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Achievements + Leaderboards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-600" />
                Achievement Badges
              </CardTitle>
              <CardDescription>Automatically unlocked when milestones are met</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {achievements.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border p-4 ${
                    a.unlocked
                      ? 'border-emerald-200 bg-emerald-50/70'
                      : 'border-surface-border bg-surface-canvas opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-ink">{a.title}</span>
                    <Badge tone={a.unlocked ? 'emerald' : 'neutral'}>
                      {a.unlocked ? 'Unlocked' : 'Locked'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-secondary">{a.description}</p>
                  <p className="mt-1 text-[11px] font-medium text-emerald-800">
                    Bonus: +{a.pointsBonus} pts
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-emerald-600" />
                  Leaderboards
                </CardTitle>
              </div>
              <div className="flex gap-1.5">
                {(['individuals', 'departments', 'institutions'] as const).map((k) => (
                  <Button
                    key={k}
                    size="sm"
                    variant={tab === k ? 'primary' : 'outline'}
                    onClick={() => setTab(k)}
                  >
                    {k[0].toUpperCase() + k.slice(1)}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {leaderboards && tab === 'individuals' && (
                <div className="space-y-2">
                  {leaderboards.individuals.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between rounded-lg border border-surface-border px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 font-mono text-xs font-bold text-emerald-700">
                          #{row.rank}
                        </span>
                        <div>
                          <p className="font-medium text-ink">{row.name}</p>
                          {row.department && (
                            <p className="text-[11px] text-ink-muted">{row.department}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums text-emerald-700">
                          {row.points} pts
                        </p>
                        <p className="flex items-center justify-end gap-1 text-[11px] text-ink-muted">
                          <Flame className="h-3 w-3 text-amber-500" />
                          {row.streak}d
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {leaderboards && tab === 'departments' && (
                <div className="space-y-2">
                  {leaderboards.departments.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between rounded-lg border border-surface-border px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 font-mono text-xs font-bold text-emerald-700">
                          #{row.rank}
                        </span>
                        <div>
                          <p className="font-medium text-ink">{row.name}</p>
                          <p className="text-[11px] text-ink-muted">{row.memberCount} members</p>
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums text-emerald-700">
                        {row.totalPoints} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {leaderboards && tab === 'institutions' && (
                <div className="space-y-2">
                  {leaderboards.institutions.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center justify-between rounded-lg border border-surface-border px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 font-mono text-xs font-bold text-emerald-700">
                          #{row.rank}
                        </span>
                        <div>
                          <p className="font-medium text-ink">{row.name}</p>
                          <p className="text-[11px] text-ink-muted">{row.city}</p>
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums text-emerald-700">
                        {row.totalPoints} pts
                      </span>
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
