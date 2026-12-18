'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Leaf } from 'lucide-react';
import { UserRole } from '@ecotrack/shared';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/services/api-client';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

const demoAccounts = [
  { label: 'Student', email: 'student@greenvalley.edu' },
  { label: 'Institution Admin', email: 'admin@greenvalley.edu' },
  { label: 'Waste Partner', email: 'partner@cleanearth.org' },
  { label: 'Super Admin', email: 'superadmin@ecotrack.io' },
];

const showDemoLogin =
  process.env.NEXT_PUBLIC_SHOW_DEMO_LOGIN === 'true' ||
  (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_SHOW_DEMO_LOGIN !== 'false');

function getDefaultRouteForRole(role: UserRole, onboardingCompleted: boolean) {
  if (!onboardingCompleted && role === UserRole.USER) return '/onboarding';
  if (role === UserRole.INSTITUTION_ADMIN || role === UserRole.SUPER_ADMIN) {
    return '/admin/dashboard';
  }
  if (role === UserRole.WASTE_PARTNER) return '/partner/dashboard';
  return '/dashboard';
}

function isSafeRelativeNext(nextParam: string | null, role: UserRole): string | null {
  if (!nextParam || !nextParam.startsWith('/') || nextParam.startsWith('//')) return null;
  if (role === UserRole.INSTITUTION_ADMIN || role === UserRole.SUPER_ADMIN) {
    return nextParam.startsWith('/admin') ? nextParam : null;
  }
  if (role === UserRole.WASTE_PARTNER) {
    return nextParam.startsWith('/partner') ? nextParam : null;
  }
  if (nextParam.startsWith('/admin') || nextParam.startsWith('/partner')) {
    return null;
  }
  return nextParam;
}

function LoginFormInner() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const expired = searchParams.get('expired') === '1';
  const nextParam = searchParams.get('next');

  useEffect(() => {
    if (!loading && user) {
      const safeNext = isSafeRelativeNext(nextParam, user.role);
      router.replace(safeNext ?? getDefaultRouteForRole(user.role, user.onboardingCompleted));
    }
  }, [loading, user, nextParam, router]);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    setSubmitting(true);
    try {
      const loggedInUser = await login(values.email, values.password);
      toast({ title: `Welcome back, ${loggedInUser.firstName}`, variant: 'success' });
      const safeNext = isSafeRelativeNext(nextParam, loggedInUser.role);
      router.push(
        safeNext ?? getDefaultRouteForRole(loggedInUser.role, loggedInUser.onboardingCompleted),
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in';
      toast({ title: 'Sign in failed', description: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-bold text-ink">Sign in to your account</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Access your personal tracker, institutional console, or partner portal.
        </p>

        {expired && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            Your session expired. Please sign in again to continue.
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Email Address</label>
            <Input type="email" placeholder="you@institution.edu" {...register('email')} />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-ink">Password</label>
              <Link href="/forgot-password" className="text-xs font-medium text-emerald-700 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input type="password" placeholder="••••••••" {...register('password')} />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" loading={submitting}>
            Sign In
          </Button>
        </form>

        {showDemoLogin && (
          <div className="mt-6 border-t border-surface-border pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Demo Credentials (Development Seed)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setValue('email', acc.email);
                    setValue('password', 'EcoDemo!2026');
                  }}
                  className="rounded-lg border border-surface-border bg-surface-canvas px-2.5 py-2 text-left text-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50"
                >
                  <p className="font-semibold text-ink">{acc.label}</p>
                  <p className="truncate text-[11px] text-ink-muted">{acc.email}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-ink-muted">
          New to EcoTrack?{' '}
          <Link href="/register" className="font-semibold text-emerald-700 hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-canvas px-4 py-12">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
          <Leaf className="h-5 w-5" />
        </span>
        <span className="text-xl font-bold text-ink">EcoTrack</span>
      </Link>

      <Suspense fallback={<div className="text-sm text-ink-muted">Loading...</div>}>
        <LoginFormInner />
      </Suspense>
    </div>
  );
}
