'use client';

import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDateTime } from '@/lib/utils';

interface SessionItem {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
}

interface NotificationPrefs {
  challengeReminders: boolean;
  reportUpdates: boolean;
  collectionUpdates: boolean;
  achievements: boolean;
  announcements: boolean;
}

export default function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    challengeReminders: true,
    reportUpdates: true,
    collectionUpdates: true,
    achievements: true,
    announcements: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName);
      setLastName(user.lastName);
      setTimezone(user.timezone);
    }
    apiFetch<SessionItem[]>('/auth/sessions').then(setSessions).catch(() => {});
    apiFetch<NotificationPrefs>('/notifications/preferences').then(setPrefs).catch(() => {});
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ firstName, lastName, timezone }),
      });
      await refreshUser();
      toast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const togglePref = async (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      await apiFetch('/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ [key]: next[key] }),
      });
      toast({ title: 'Notification preference saved', variant: 'success' });
    } catch {
      setPrefs(prefs);
    }
  };

  const revokeSession = async (id: string) => {
    await apiFetch(`/auth/sessions/${id}`, { method: 'DELETE' });
    setSessions((prev) => prev.filter((s) => s.id !== id));
    toast({ title: 'Session revoked', variant: 'success' });
  };

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Profile & Preferences</h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">First Name</label>
                    <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">Last Name</label>
                    <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">Timezone</label>
                  <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                </div>
                <Button type="submit" loading={saving}>
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { key: 'challengeReminders' as const, label: 'Challenge reminders & completions' },
                { key: 'reportUpdates' as const, label: 'Waste report verification updates' },
                { key: 'achievements' as const, label: 'Achievement badge unlocks' },
                { key: 'announcements' as const, label: 'Institutional announcements' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-surface-border p-3 text-sm"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={() => togglePref(item.key)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Active Sessions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-surface-border p-3 text-xs"
              >
                <div>
                  <p className="font-medium text-ink">{s.userAgent || 'Browser Session'}</p>
                  <p className="text-ink-muted">
                    IP: {s.ipAddress || 'unknown'} · Created {formatLocalDateTime(s.createdAt)}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => revokeSession(s.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
