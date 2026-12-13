'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Leaf } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

interface InstitutionOption {
  id: string;
  name: string;
  city: string;
  departments: Array<{ id: string; name: string; code: string }>;
}

export default function OnboardingPage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [institutions, setInstitutions] = useState<InstitutionOption[]>([]);
  const [institutionId, setInstitutionId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [baselineWeeklyGrams, setBaselineWeeklyGrams] = useState('350');
  const [targetWeightGrams, setTargetWeightGrams] = useState('220');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    apiFetch<InstitutionOption[]>('/institutions', { skipAuthRetry: true })
      .then((list) => {
        setInstitutions(list);
        if (list.length > 0) {
          setInstitutionId(list[0].id);
          if (list[0].departments.length > 0) {
            setDepartmentId(list[0].departments[0].id);
          }
        }
      })
      .catch(() => {});
  }, [loading, user, router]);

  const selectedInst = institutions.find((i) => i.id === institutionId);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionId) {
      toast({ title: 'Select an institution', variant: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/users/me/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          institutionId,
          departmentId: departmentId || undefined,
          goalPeriod: 'WEEKLY',
          baselineWeeklyGrams: Number(baselineWeeklyGrams) || 350,
          targetWeightGrams: Number(targetWeightGrams) || 220,
        }),
      });
      await refreshUser();
      toast({ title: 'Onboarding complete', description: 'Welcome to EcoTrack.', variant: 'success' });
      router.push('/dashboard');
    } catch (err) {
      toast({
        title: 'Onboarding error',
        description: err instanceof ApiError ? err.message : 'Unable to save setup',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-canvas px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
          <Leaf className="h-5 w-5" />
        </span>
        <span className="text-xl font-bold text-ink">EcoTrack Onboarding</span>
      </div>

      <Card className="w-full max-w-lg">
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-bold text-ink">Personalize your sustainability workspace</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Select your campus or organization and set your initial weekly plastic reduction goal.
          </p>

          <form onSubmit={handleComplete} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Institution *</label>
              <Select
                value={institutionId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setInstitutionId(nextId);
                  const found = institutions.find((i) => i.id === nextId);
                  setDepartmentId(found?.departments[0]?.id ?? '');
                }}
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.city})
                  </option>
                ))}
              </Select>
            </div>

            {selectedInst && selectedInst.departments.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">Department</label>
                <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                  <option value="">General / Unassigned</option>
                  {selectedInst.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Estimated Weekly Baseline (g)
                </label>
                <Input
                  type="number"
                  min={10}
                  value={baselineWeeklyGrams}
                  onChange={(e) => setBaselineWeeklyGrams(e.target.value)}
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  Used to measure plastic reduction % over time.
                </p>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">
                  Weekly Target Cap (g)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={targetWeightGrams}
                  onChange={(e) => setTargetWeightGrams(e.target.value)}
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  Your goal for weekly plastic intake.
                </p>
              </div>
            </div>

            <Button type="submit" className="w-full" loading={submitting}>
              Complete Setup & Enter Dashboard
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
