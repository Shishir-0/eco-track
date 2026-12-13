'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDate } from '@/lib/utils';

interface CampaignRow {
  id: string;
  title: string;
  description: string;
  targetGoal: string;
  status: string;
  startsAt: string;
  endsAt: string;
}

export default function AdminCampaignsPage() {
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [title, setTitle] = useState('');
  const [targetGoal, setTargetGoal] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<CampaignRow[]>('/campaigns');
    setCampaigns(res);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const now = new Date();
      const ends = new Date(now.getTime() + 30 * 86400000);
      await apiFetch('/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title,
          targetGoal,
          description,
          startsAt: now.toISOString(),
          endsAt: ends.toISOString(),
        }),
      });
      toast({ title: 'Campaign created', variant: 'success' });
      setTitle('');
      setTargetGoal('');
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
        <h1 className="text-2xl font-bold tracking-tight text-ink">Campus Campaigns</h1>

        <Card>
          <CardHeader>
            <CardTitle>Organize Sustainability Campaign</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  placeholder="Campaign Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <Input
                  placeholder="Target Goal (e.g., Zero plastic cups at Fest)"
                  value={targetGoal}
                  onChange={(e) => setTargetGoal(e.target.value)}
                  required
                />
              </div>
              <Textarea
                placeholder="Campaign details and coordination instructions..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
              <Button type="submit">Launch Campaign</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <Badge tone="emerald">{c.status}</Badge>
                  <span className="text-xs text-ink-muted">Ends {formatLocalDate(c.endsAt)}</span>
                </div>
                <h3 className="mt-2 font-semibold text-ink">{c.title}</h3>
                <p className="mt-1 text-xs font-medium text-emerald-700">Goal: {c.targetGoal}</p>
                <p className="mt-2 text-xs text-ink-secondary">{c.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
