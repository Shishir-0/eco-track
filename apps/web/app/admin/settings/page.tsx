'use client';

import React, { useEffect, useState } from 'react';
import { Megaphone, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
  actor: { email: string; firstName: string; lastName: string; role: string } | null;
}

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [logs, setLogs] = useState<AuditRow[]>([]);

  useEffect(() => {
    apiFetch<AuditRow[]>('/admin/audit-logs').then(setLogs).catch(() => {});
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ sentCount: number }>('/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({ title, message }),
      });
      toast({
        title: 'Announcement sent',
        description: `Delivered to ${res.sentCount} members.`,
        variant: 'success',
      });
      setTitle('');
      setMessage('');
    } catch (err) {
      toast({
        title: 'Failed to send announcement',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Settings, Announcements & Security Audit Log
        </h1>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-600" />
              Broadcast Institutional Announcement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBroadcast} className="space-y-3">
              <Input
                placeholder="Announcement Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Textarea
                placeholder="Message to all institution members..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />
              <Button type="submit">Send Announcement</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Audit Trail
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {logs.slice(0, 20).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 rounded-lg border border-surface-border p-3 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="font-mono font-semibold text-emerald-800">{log.action}</span>{' '}
                  <span className="text-ink-secondary">
                    on {log.entityType} ({log.entityId ?? '—'})
                  </span>
                  {log.actor && (
                    <span className="text-ink-muted">
                      {' '}
                      by {log.actor.email} ({log.actor.role})
                    </span>
                  )}
                </div>
                <span className="text-ink-muted">{formatLocalDateTime(log.createdAt)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
