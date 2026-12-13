'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { AdoptionStatus, PLASTIC_CATEGORY_LABELS, PlasticCategory } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDate } from '@/lib/utils';

interface AlternativeItem {
  id: string;
  name: string;
  targetCategory: PlasticCategory;
  description: string;
  environmentalBenefit: string;
  estimatedCostRange: string | null;
}

interface RecommendationItem {
  alternative: AlternativeItem;
  adoptionStatus: AdoptionStatus | null;
  matchedCategoryCount: number;
  matchedCategoryWeightGrams: number;
  reason: string;
}

interface UserAdoption {
  id: string;
  alternativeId: string;
  status: AdoptionStatus;
  adoptedAt: string | null;
  alternative: AlternativeItem;
}

export default function AlternativesPage() {
  const { toast } = useToast();
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [adoptions, setAdoptions] = useState<UserAdoption[]>([]);
  const [catalogue, setCatalogue] = useState<AlternativeItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, adpRes, catRes] = await Promise.all([
        apiFetch<{ recommendations: RecommendationItem[] }>('/alternatives/recommendations'),
        apiFetch<UserAdoption[]>('/alternatives/adoptions'),
        apiFetch<AlternativeItem[]>(
          `/alternatives${categoryFilter ? `?category=${categoryFilter}` : ''}`,
        ),
      ]);
      setRecommendations(recRes.recommendations);
      setAdoptions(adpRes);
      setCatalogue(catRes);
    } catch (err) {
      toast({
        title: 'Failed to load alternatives',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAdopt = async (alternativeId: string) => {
    try {
      await apiFetch('/alternatives/adoptions', {
        method: 'POST',
        body: JSON.stringify({ alternativeId, status: AdoptionStatus.ADOPTED }),
      });
      toast({ title: 'Alternative adopted', description: 'Recorded in your sustainability profile.', variant: 'success' });
      loadData();
    } catch (err) {
      toast({
        title: 'Adoption failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleStatusChange = async (adoptionId: string, status: AdoptionStatus) => {
    try {
      await apiFetch(`/alternatives/adoptions/${adoptionId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast({ title: 'Adoption status updated', variant: 'success' });
      loadData();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const adoptedIds = new Set(
    adoptions.filter((a) => a.status === AdoptionStatus.ADOPTED).map((a) => a.alternativeId),
  );

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Sustainable Alternative Recommendations
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Prioritized substitutes matched to your most frequently consumed single-use plastic categories.
          </p>
        </div>

        {/* Personalized Recommendations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              Recommended For You
            </CardTitle>
            <CardDescription>
              Adopting an alternative logs habit transition; plastic avoided is verified via baseline reduction.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Skeleton className="h-36 w-full" />
                <Skeleton className="h-36 w-full" />
              </div>
            ) : recommendations.length === 0 ? (
              <EmptyState
                title="All recommended alternatives adopted"
                description="Explore the full catalogue below to track additional sustainable swaps."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {recommendations.slice(0, 6).map((rec) => (
                  <div
                    key={rec.alternative.id}
                    className="flex flex-col justify-between rounded-xl border border-surface-border bg-surface-canvas p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="emerald">
                          {PLASTIC_CATEGORY_LABELS[rec.alternative.targetCategory]}
                        </Badge>
                        {rec.alternative.estimatedCostRange && (
                          <span className="text-xs font-medium text-ink-muted">
                            {rec.alternative.estimatedCostRange}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-ink">
                        {rec.alternative.name}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-emerald-700">{rec.reason}</p>
                      <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                        {rec.alternative.environmentalBenefit}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      className="mt-4 w-full"
                      onClick={() => handleAdopt(rec.alternative.id)}
                    >
                      Mark as Adopted
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Adopted Tracking */}
        <Card>
          <CardHeader>
            <CardTitle>Your Adopted & Tracked Alternatives</CardTitle>
          </CardHeader>
          <CardContent>
            {adoptions.length === 0 ? (
              <p className="text-sm text-ink-muted">
                You have not adopted any alternatives yet. Click &ldquo;Mark as Adopted&rdquo; on any recommendation above.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {adoptions.map((adp) => (
                  <div
                    key={adp.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-surface-border bg-white p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{adp.alternative.name}</p>
                      <p className="text-xs text-ink-muted">
                        {adp.adoptedAt ? `Adopted ${formatLocalDate(adp.adoptedAt)}` : 'Tracked'}
                      </p>
                    </div>
                    <Select
                      className="sm:w-40"
                      value={adp.status}
                      onChange={(e) =>
                        handleStatusChange(adp.id, e.target.value as AdoptionStatus)
                      }
                    >
                      <option value={AdoptionStatus.ADOPTED}>Adopted</option>
                      <option value={AdoptionStatus.INTERESTED}>Interested</option>
                      <option value={AdoptionStatus.PAUSED}>Paused</option>
                      <option value={AdoptionStatus.DISCONTINUED}>Discontinued</option>
                    </Select>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Full Catalogue */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Full Sustainable Alternatives Catalogue</CardTitle>
            <Select
              className="sm:w-56"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Plastic Categories</option>
              {Object.entries(PLASTIC_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {catalogue.map((item) => {
                const isAdopted = adoptedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-xl border border-surface-border p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <Badge>{PLASTIC_CATEGORY_LABELS[item.targetCategory]}</Badge>
                        {item.estimatedCostRange && (
                          <span className="text-xs text-ink-muted">{item.estimatedCostRange}</span>
                        )}
                      </div>
                      <h4 className="mt-2 font-semibold text-ink">{item.name}</h4>
                      <p className="mt-1 text-xs text-ink-secondary">{item.description}</p>
                    </div>
                    <div className="mt-4">
                      {isAdopted ? (
                        <Badge tone="emerald">
                          <Check className="mr-1 h-3 w-3" />
                          Adopted
                        </Badge>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => handleAdopt(item.id)}>
                          Adopt Alternative
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
