'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { UserRole } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch, ApiError } from '@/services/api-client';

interface AdminUserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  sustainabilityPoints: number;
  userInstitutions: Array<{
    institution: { name: string };
    department: { name: string } | null;
  }>;
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '50' });
      if (search.trim()) qs.set('search', search.trim());
      if (roleFilter) qs.set('role', roleFilter);
      const res = await apiFetch<{ items: AdminUserRow[] }>(`/admin/users?${qs}`);
      setUsers(res.items);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleActive = async (u: AdminUserRow) => {
    try {
      await apiFetch(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      toast({ title: `User ${u.isActive ? 'deactivated' : 'activated'}`, variant: 'success' });
      load();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const changeRole = async (u: AdminUserRow, nextRole: UserRole) => {
    if (nextRole === u.role) return;
    try {
      await apiFetch(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      toast({ title: `Role updated to ${nextRole}`, variant: 'success' });
      load();
    } catch (err) {
      toast({
        title: 'Role change failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const assignableRoles =
    currentUser?.role === UserRole.SUPER_ADMIN
      ? Object.values(UserRole)
      : [UserRole.USER, UserRole.INSTITUTION_ADMIN, UserRole.WASTE_PARTNER];

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">User Management</h1>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Scoped Members</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
                <Input
                  className="pl-9 sm:w-56"
                  placeholder="Search name or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select
                className="sm:w-44"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="">All Roles</option>
                {Object.values(UserRole).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-44 w-full" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-surface-border text-xs font-semibold text-ink-muted">
                      <th className="py-3 pr-4">User</th>
                      <th className="py-3 pr-4">Role</th>
                      <th className="py-3 pr-4">Department</th>
                      <th className="py-3 pr-4">Points</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {users.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      return (
                        <tr key={u.id}>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-ink">
                              {u.firstName} {u.lastName}
                            </p>
                            <p className="text-xs text-ink-muted">{u.email}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <Select
                              className="h-8 w-44 text-xs"
                              value={u.role}
                              disabled={isSelf}
                              aria-label={`Role for ${u.email}`}
                              onChange={(e) => changeRole(u, e.target.value as UserRole)}
                            >
                              {assignableRoles.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                              {!assignableRoles.includes(u.role) && (
                                <option value={u.role}>{u.role}</option>
                              )}
                            </Select>
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-secondary">
                            {u.userInstitutions[0]?.department?.name ?? '—'}
                          </td>
                          <td className="py-3 pr-4 tabular-nums">{u.sustainabilityPoints}</td>
                          <td className="py-3 pr-4">
                            <Badge tone={u.isActive ? 'emerald' : 'red'}>
                              {u.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isSelf}
                              onClick={() => toggleActive(u)}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
