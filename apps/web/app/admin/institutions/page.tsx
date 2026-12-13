'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { UserRole } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch, ApiError } from '@/services/api-client';

interface Institution {
  id: string;
  name: string;
  slug: string;
  type: string;
  city: string;
  state: string;
  _count: { userInstitutions: number };
}

export default function AdminInstitutionsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [list, setList] = useState<Institution[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<Institution[]>('/institutions');
    setList(res);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/institutions', {
        method: 'POST',
        body: JSON.stringify({ name, slug, city, state }),
      });
      toast({ title: 'Institution created', variant: 'success' });
      setName('');
      setSlug('');
      setCity('');
      setState('');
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
        <h1 className="text-2xl font-bold tracking-tight text-ink">Institutions</h1>

        {user?.role === UserRole.SUPER_ADMIN && (
          <Card>
            <CardHeader>
              <CardTitle>Register New Institution (Super Admin)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <Input placeholder="Institution Name" value={name} onChange={(e) => setName(e.target.value)} required />
                <Input placeholder="slug-name" value={slug} onChange={(e) => setSlug(e.target.value)} required />
                <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} required />
                <Input placeholder="State" value={state} onChange={(e) => setState(e.target.value)} required />
                <Button type="submit">Add Institution</Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((inst) => (
            <Card key={inst.id}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <Badge tone="emerald">{inst.type}</Badge>
                  <span className="text-xs text-ink-muted">{inst._count.userInstitutions} members</span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-ink">{inst.name}</h3>
                <p className="text-xs text-ink-secondary">
                  {inst.city}, {inst.state} · <span className="font-mono">{inst.slug}</span>
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
