'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PLASTIC_CATEGORY_LABELS, PlasticCategory } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

interface AltRow {
  id: string;
  name: string;
  targetCategory: PlasticCategory;
  description: string;
  environmentalBenefit: string;
  estimatedCostRange: string | null;
}

export default function AdminAlternativesPage() {
  const { toast } = useToast();
  const [list, setList] = useState<AltRow[]>([]);
  const [name, setName] = useState('');
  const [targetCategory, setTargetCategory] = useState<PlasticCategory>(PlasticCategory.BOTTLES);
  const [description, setDescription] = useState('');
  const [environmentalBenefit, setEnvironmentalBenefit] = useState('');
  const [estimatedCostRange, setEstimatedCostRange] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<AltRow[]>('/alternatives');
    setList(res);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/alternatives', {
        method: 'POST',
        body: JSON.stringify({
          name,
          targetCategory,
          description,
          environmentalBenefit,
          estimatedCostRange: estimatedCostRange || undefined,
        }),
      });
      toast({ title: 'Alternative added', variant: 'success' });
      setName('');
      setDescription('');
      setEnvironmentalBenefit('');
      setEstimatedCostRange('');
      load();
    } catch (err) {
      toast({
        title: 'Create failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Sustainable Alternatives Catalogue
        </h1>

        <Card>
          <CardHeader>
            <CardTitle>Add Recommended Alternative</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Input
                placeholder="Alternative Name (e.g., Copper Water Bottle)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as PlasticCategory)}
              >
                {Object.entries(PLASTIC_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
              <Input
                placeholder="Environmental Benefit"
                value={environmentalBenefit}
                onChange={(e) => setEnvironmentalBenefit(e.target.value)}
                required
              />
              <Input
                placeholder="Cost Range (optional, e.g., ₹400–₹700)"
                value={estimatedCostRange}
                onChange={(e) => setEstimatedCostRange(e.target.value)}
              />
              <Button type="submit">Add Alternative</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((alt) => (
            <Card key={alt.id}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <Badge tone="emerald">{PLASTIC_CATEGORY_LABELS[alt.targetCategory]}</Badge>
                  {alt.estimatedCostRange && (
                    <span className="text-xs text-ink-muted">{alt.estimatedCostRange}</span>
                  )}
                </div>
                <h3 className="mt-2 font-semibold text-ink">{alt.name}</h3>
                <p className="mt-1 text-xs text-ink-secondary">{alt.description}</p>
                <p className="mt-1 text-xs text-emerald-800">{alt.environmentalBenefit}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
