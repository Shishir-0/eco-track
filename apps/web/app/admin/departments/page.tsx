'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch, ApiError } from '@/services/api-client';

interface DepartmentRow {
  id: string;
  name: string;
  code: string;
  _count: { userInstitutions: number };
}

export default function AdminDepartmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  const load = useCallback(async () => {
    if (!user?.institutionId) return;
    const res = await apiFetch<DepartmentRow[]>(`/institutions/${user.institutionId}/departments`);
    setDepartments(res);
  }, [user?.institutionId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.institutionId) return;
    try {
      await apiFetch(`/institutions/${user.institutionId}/departments`, {
        method: 'POST',
        body: JSON.stringify({ name, code }),
      });
      toast({ title: 'Department added', variant: 'success' });
      setName('');
      setCode('');
      load();
    } catch (err) {
      toast({
        title: 'Failed to create department',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleDelete = async (deptId: string) => {
    if (!user?.institutionId) return;
    await apiFetch(`/institutions/${user.institutionId}/departments/${deptId}`, {
      method: 'DELETE',
    });
    toast({ title: 'Department deleted', variant: 'success' });
    load();
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Department Management</h1>

        <Card>
          <CardHeader>
            <CardTitle>Add Department</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
              <Input
                placeholder="Department Name (e.g., Biotechnology)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                className="sm:w-36"
                placeholder="Code (BIO)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
              <Button type="submit">Create</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <Card key={d.id}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <span className="font-mono text-xs font-semibold text-emerald-700">{d.code}</span>
                  <h3 className="text-base font-semibold text-ink">{d.name}</h3>
                  <p className="text-xs text-ink-muted">{d._count.userInstitutions} members</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(d.id)}
                  className="rounded-lg p-2 text-ink-muted hover:bg-red-50 hover:text-red-700"
                  aria-label="Delete department"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
