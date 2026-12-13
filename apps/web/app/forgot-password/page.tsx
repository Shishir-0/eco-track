'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; devResetToken?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
          skipAuthRetry: true,
        },
      );
      if (res.devResetToken) setDevToken(res.devResetToken);
      toast({ title: 'Reset instructions sent', description: res.message, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof ApiError ? err.message : 'Request failed',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas px-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-bold text-ink">Forgot Password</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enter your account email to request a secure password reset token.
          </p>
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@institution.edu"
              required
            />
            <Button type="submit" className="w-full" loading={loading}>
              Request Reset Token
            </Button>
          </form>
          {devToken && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="font-semibold">Development Reset Token:</p>
              <p className="mt-1 break-all font-mono">{devToken}</p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                className="mt-2 inline-block font-semibold text-emerald-800 underline"
              >
                Proceed to Reset Password →
              </Link>
            </div>
          )}
          <p className="mt-5 text-center text-xs text-ink-muted">
            <Link href="/login" className="text-emerald-700 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
