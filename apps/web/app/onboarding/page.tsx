'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Leaf, RefreshCw } from 'lucide-react';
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
  const [institutionsLoading, setInstitutionsLoading] = useState(true);
  const [institutionsError, setInstitutionsError] = useState<string | null>(null);
  const [institutionId, setInstitutionId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [baselineWeeklyGrams, setBaselineWeeklyGrams] = useState('350');
  const [targetWeightGrams, setTargetWeightGrams] = useState('220');
  const [submitting, setSubmitting] = useState(false);

  const selectedInstRef = useRef(institutionId);
  const selectedDeptRef = useRef(departmentId);
  selectedInstRef.current = institutionId;
  selectedDeptRef.current = departmentId;

  const loadInstitutions = useCallback(async () => {
    setInstitutionsLoading(true);
    setInstitutionsError(null);
    try {
      const list = await apiFetch<InstitutionOption[]>('/institutions', { skipAuthRetry: true });
      const normalized = Array.isArray(list) ? list : [];
      setInstitutions(normalized);
      if (normalized.length > 0) {
        const chosen =
          normalized.find((i) => i.id === selectedInstRef.current) ?? normalized[0];
        const nextDept =
          chosen.departments.find((d) => d.id === selectedDeptRef.current)?.id ??
          chosen.departments[0]?.id ??
          '';
        setInstitutionId(chosen.id);
        setDepartmentId(nextDept);
      } else {
        setInstitutionId('');
        setDepartmentId('');
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to load institutions from the server. Please try again.';
      setInstitutions([]);
      setInstitutionId('');
      setDepartmentId('');
      setInstitutionsError(msg);
    } finally {
      setInstitutionsLoading(false);
    }
  }, []);

  const userId = user?.id;

  useEffect(() => {
    if (!loading && !userId) {
      router.replace('/login');
    }
  }, [loading, userId, router]);

  useEffect(() => {
    if (!loading && userId) {
      void loadInstitutions();
    }
  }, [loading, userId, loadInstitutions]);

  const selectedInst = institutions.find((i) => i.id === institutionId);
  const isDropdownDisabled =
    institutionsLoading || Boolean(institutionsError) || institutions.length === 0 || submitting;

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!institutionId) {
      toast({
        title: 'Select an institution',
        description: institutionsError || 'Choose an active institution before continuing.',
        variant: 'error',
      });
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
              <label
                htmlFor="onboarding-institution"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Institution *
              </label>
              <Select
                id="onboarding-institution"
                name="institutionId"
                required
                aria-busy={institutionsLoading}
                aria-invalid={Boolean(institutionsError)}
                disabled={isDropdownDisabled}
                value={institutionId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setInstitutionId(nextId);
                  const found = institutions.find((i) => i.id === nextId);
                  setDepartmentId(found?.departments[0]?.id ?? '');
                }}
              >
                {institutionsLoading ? (
                  <option value="">Loading institutions...</option>
                ) : institutionsError ? (
                  <option value="">Unable to load institutions</option>
                ) : institutions.length === 0 ? (
                  <option value="">No institutions available</option>
                ) : (
                  <>
                    <option value="" disabled>
                      Select an institution...
                    </option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name} ({inst.city})
                      </option>
                    ))}
                  </>
                )}
              </Select>

              {institutionsError && (
                <div
                  role="alert"
                  className="mt-2 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{institutionsError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadInstitutions()}
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-red-900 underline hover:no-underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              )}

              {!institutionsLoading && !institutionsError && institutions.length === 0 && (
                <div
                  role="status"
                  className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
                >
                  <span>
                    No active institutions are registered yet. Retry loading or contact an administrator.
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadInstitutions()}
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-950 underline hover:no-underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              )}
            </div>

            {selectedInst && selectedInst.departments.length > 0 && (
              <div>
                <label
                  htmlFor="onboarding-department"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Department
                </label>
                <Select
                  id="onboarding-department"
                  name="departmentId"
                  disabled={submitting}
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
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
                <label
                  htmlFor="onboarding-baseline"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Estimated Weekly Baseline (g)
                </label>
                <Input
                  id="onboarding-baseline"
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
                <label
                  htmlFor="onboarding-target"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Weekly Target Cap (g)
                </label>
                <Input
                  id="onboarding-target"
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

            <Button
              type="submit"
              className="w-full"
              loading={submitting}
              disabled={isDropdownDisabled || !institutionId}
            >
              Complete Setup & Enter Dashboard
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
