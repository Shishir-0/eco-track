'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
        skipAuthRetry: true,
      });
      toast({ title: 'Password updated', description: 'Sign in with your new password.', variant: 'success' });
      router.push('/login');
    } catch (err) {
      toast({
        title: 'Reset failed',
        description: err instanceof ApiError ? err.message : 'Unable to reset password',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-bold text-ink">Reset Password</h1>
        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Reset Token</label>
            <Input value={token} onChange={(e) => setToken(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">New Password</label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, upper + lower + number"
              required
            />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Update Password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas px-4">
      <Suspense fallback={<div className="text-sm text-ink-muted">Loading...</div>}>
        <ResetPasswordInner />
      </Suspense>
    </div>
  );
}
