'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChallengeDTO, ChallengeFrequency } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDate } from '@/lib/utils';

export default function AdminChallengesPage() {
  const { toast } = useToast();
  const [challenges, setChallenges] = useState<ChallengeDTO[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<ChallengeFrequency>(ChallengeFrequency.WEEKLY);
  const [targetCount, setTargetCount] = useState('5');
  const [pointsReward, setPointsReward] = useState('100');

  const load = useCallback(async () => {
    const res = await apiFetch<ChallengeDTO[]>('/challenges');
    setChallenges(res);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const now = new Date();
      const ends = new Date(now.getTime() + 30 * 86400000);
      await apiFetch('/challenges', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          frequency,
          targetCount: Number(targetCount),
          pointsReward: Number(pointsReward),
          startsAt: now.toISOString(),
          endsAt: ends.toISOString(),
        }),
      });
      toast({ title: 'Challenge published', variant: 'success' });
      setTitle('');
      setDescription('');
      load();
    } catch (err) {
      toast({
        title: 'Create failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Sustainability Challenges Management
        </h1>

        <Card>
          <CardHeader>
            <CardTitle>Launch Institutional Challenge</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-5">
              <Input
                className="md:col-span-2"
                placeholder="Challenge Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as ChallengeFrequency)}
              >
                {Object.values(ChallengeFrequency).map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                min={1}
                placeholder="Target Days/Count"
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                required
              />
              <Input
                type="number"
                min={5}
                placeholder="Points"
                value={pointsReward}
                onChange={(e) => setPointsReward(e.target.value)}
                required
              />
              <Input
                className="md:col-span-4"
                placeholder="Challenge description and participation criteria..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
              <Button type="submit">Create Challenge</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {challenges.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <Badge tone="emerald">{c.frequency}</Badge>
                  <Badge>{c.status}</Badge>
                </div>
                <h3 className="mt-2 font-semibold text-ink">{c.title}</h3>
                <p className="mt-1 text-xs text-ink-secondary">{c.description}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  Target: {c.targetCount} · Reward: +{c.pointsReward} pts · Ends{' '}
                  {formatLocalDate(c.endsAt)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
