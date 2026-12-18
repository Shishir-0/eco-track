'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
        skipAuthRetry: true,
      });
      setVerified(true);
      toast({
        title: 'Email verified',
        description: 'You can now sign in and complete onboarding.',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Verification failed',
        description: err instanceof ApiError ? err.message : 'Invalid token',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      toast({ title: 'Enter your email address to resend', variant: 'error' });
      return;
    }
    setResending(true);
    try {
      const res = await apiFetch<{ message: string; devVerificationToken?: string }>(
        '/auth/resend-verification',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
          skipAuthRetry: true,
        },
      );
      if (res.devVerificationToken) {
        setToken(res.devVerificationToken);
      }
      toast({ title: 'Verification requested', description: res.message, variant: 'success' });
    } catch (err) {
      toast({
        title: 'Could not resend',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 sm:p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          {verified ? <CheckCircle2 className="h-6 w-6" /> : <MailCheck className="h-6 w-6" />}
        </div>
        <h1 className="text-xl font-bold text-ink">
          {verified ? 'Email Verified' : 'Verify Your Email'}
        </h1>
        {verified ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-ink-secondary">
              Your email has been confirmed. Sign in to select your institution and set your
              sustainability baseline.
            </p>
            <Button className="w-full" onClick={() => router.push('/login')}>
              Continue to Sign In
            </Button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleVerify} className="space-y-4">
              <p className="text-sm text-ink-secondary">
                Enter your verification token below to activate your account.
              </p>
              <Input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste verification token"
                required
              />
              <Button type="submit" className="w-full" loading={loading}>
                Verify Email
              </Button>
            </form>

            <div className="border-t border-surface-border pt-4">
              <p className="mb-2 text-xs text-ink-muted">Need a fresh verification email?</p>
              <div className="flex gap-2">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.edu"
                />
                <Button type="button" variant="outline" onClick={handleResend} loading={resending}>
                  Resend
                </Button>
              </div>
            </div>

            <p className="text-center text-xs text-ink-muted">
              <Link href="/login" className="text-emerald-700 hover:underline">
                Back to sign in
              </Link>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas px-4">
      <Suspense fallback={<div className="text-sm text-ink-muted">Loading...</div>}>
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}
