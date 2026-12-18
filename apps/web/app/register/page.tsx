'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Leaf } from 'lucide-react';
import { AuthUserDTO } from '@ecotrack/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/use-auth';
import { apiFetch, ApiError } from '@/services/api-client';

const registerSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, 'Include uppercase, lowercase, and a number'),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading, setAuthenticatedUser } = useAuth();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace(user.onboardingCompleted ? '/dashboard' : '/onboarding');
    }
  }, [loading, user, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterForm) => {
    setSubmitting(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
      const res = await apiFetch<{
        message: string;
        requiresEmailVerification?: boolean;
        devVerificationToken?: string;
        accessToken?: string;
        user: AuthUserDTO;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...values, timezone: tz }),
        skipAuthRetry: true,
      });

      if (res.requiresEmailVerification) {
        toast({
          title: 'Account created',
          description: 'Verify your email to complete onboarding.',
          variant: 'success',
        });
        const qs = res.devVerificationToken
          ? `?token=${encodeURIComponent(res.devVerificationToken)}&email=${encodeURIComponent(values.email)}`
          : `?email=${encodeURIComponent(values.email)}`;
        router.push(`/verify-email${qs}`);
      } else {
        setAuthenticatedUser(res.user, res.accessToken);
        toast({
          title: 'Account created',
          description: 'Complete your institution and baseline setup.',
          variant: 'success',
        });
        router.push('/onboarding');
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Registration failed';
      toast({ title: 'Could not register', description: msg, variant: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-canvas px-4 py-12">
      <Link href="/" className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
          <Leaf className="h-5 w-5" />
        </span>
        <span className="text-xl font-bold text-ink">EcoTrack</span>
      </Link>

      <Card className="w-full max-w-md">
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-bold text-ink">Create your EcoTrack account</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Register your account and set up your campus sustainability profile.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">First Name</label>
                <Input placeholder="Maya" {...register('firstName')} />
                {errors.firstName && (
                  <p className="mt-1 text-xs text-red-600">{errors.firstName.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">Last Name</label>
                <Input placeholder="Sharma" {...register('lastName')} />
                {errors.lastName && (
                  <p className="mt-1 text-xs text-red-600">{errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Email Address</label>
              <Input type="email" placeholder="maya@institution.edu" {...register('email')} />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Password</label>
              <Input type="password" placeholder="At least 8 chars, mixed case + digit" {...register('password')} />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" loading={submitting}>
              Register Account
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-muted">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
