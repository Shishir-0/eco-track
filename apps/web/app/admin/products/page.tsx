'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PLASTIC_CATEGORY_LABELS, PlasticCategory } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';

interface ProductRow {
  id: string;
  name: string;
  category: PlasticCategory;
  estimatedWeightGrams: number;
  unit: string;
  description: string;
  isActive: boolean;
}

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PlasticCategory>(PlasticCategory.BOTTLES);
  const [weight, setWeight] = useState('18.5');
  const [unit, setUnit] = useState('piece');
  const [description, setDescription] = useState('');

  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<ProductRow[]>('/products?includeInactive=true');
    setProducts(res);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category,
          estimatedWeightGrams: Number(weight),
          unit,
          description,
        }),
      });
      toast({ title: 'Product created', variant: 'success' });
      setName('');
      setDescription('');
      load();
    } catch (err) {
      toast({
        title: 'Create failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleSaveWeight = async () => {
    if (!editing) return;
    try {
      await apiFetch(`/products/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          estimatedWeightGrams: Number(editWeight),
          weightChangeReason: reason || 'Updated standardized weight',
        }),
      });
      toast({
        title: 'Product weight updated',
        description: 'Historical consumption snapshots remain preserved.',
        variant: 'success',
      });
      setEditing(null);
      load();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <AppShell portal="admin">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Plastic Product Catalogue & Weight Estimates
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Configure standardized product weight estimates. Changes are versioned in weight history without mutating past logs.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Add Plastic Product</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <Input
                className="md:col-span-2"
                placeholder="Product Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as PlasticCategory)}
              >
                {Object.entries(PLASTIC_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                step="0.1"
                placeholder="Weight (g)"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
              <Input
                placeholder="Unit (bottle)"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
              />
              <Button type="submit">Add Product</Button>
              <Input
                className="md:col-span-6"
                placeholder="Short description..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="overflow-x-auto p-5">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border text-xs font-semibold text-ink-muted">
                  <th className="py-3 pr-4">Product</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Est. Weight</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-ink">{p.name}</p>
                      <p className="text-xs text-ink-muted">{p.description}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge>{PLASTIC_CATEGORY_LABELS[p.category]}</Badge>
                    </td>
                    <td className="py-3 pr-4 font-semibold tabular-nums">
                      {p.estimatedWeightGrams} g / {p.unit}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={p.isActive ? 'emerald' : 'red'}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(p);
                          setEditWeight(String(p.estimatedWeightGrams));
                          setReason('');
                        }}
                      >
                        Edit Weight
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Update Product Weight Estimate"
        description={editing?.name}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">New Estimated Weight (g)</label>
            <Input
              type="number"
              step="0.1"
              value={editWeight}
              onChange={(e) => setEditWeight(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Audit Reason</label>
            <Input
              placeholder="e.g., Campus audit average weight"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveWeight}>Save Estimate</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
