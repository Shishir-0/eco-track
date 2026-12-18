'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PLASTIC_CATEGORY_LABELS, PlasticCategory } from '@ecotrack/shared';
import { AppShell } from '@/components/layout/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { EmptyState, Skeleton } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { formatLocalDateTime, formatWeight } from '@/lib/utils';

interface Product {
  id: string;
  name: string;
  category: PlasticCategory;
  estimatedWeightGrams: number;
  unit: string;
  description: string;
}

interface ConsumptionLog {
  id: string;
  productId: string;
  quantity: number;
  unitWeightGrams: number;
  totalWeightGrams: number;
  consumedAt: string;
  notes: string | null;
  product: Product;
}

interface SummaryPayload {
  daily: { totalItems: number; totalWeightGrams: number };
  weekly: { totalItems: number; totalWeightGrams: number };
  monthly: { totalItems: number; totalWeightGrams: number };
  methodologyNote: string;
}

export default function ConsumptionTrackerPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<ConsumptionLog[]>([]);
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Create form state
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [consumedAt, setConsumedAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit / Delete modals
  const [editing, setEditing] = useState<ConsumptionLog | null>(null);
  const [editQty, setEditQty] = useState('1');
  const [editNotes, setEditNotes] = useState('');
  const [deleting, setDeleting] = useState<ConsumptionLog | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '10' });
      if (categoryFilter) qs.set('category', categoryFilter);
      if (startDate) qs.set('startDate', new Date(`${startDate}T00:00:00`).toISOString());
      if (endDate) qs.set('endDate', new Date(`${endDate}T23:59:59.999`).toISOString());
      if (search.trim()) qs.set('search', search.trim());

      const [prodList, logRes, sumRes] = await Promise.all([
        apiFetch<Product[]>('/products'),
        apiFetch<{ items: ConsumptionLog[]; meta: { totalPages: number } }>(`/consumption?${qs}`),
        apiFetch<SummaryPayload>('/consumption/summary'),
      ]);

      setProducts(prodList);
      setProductId((prev) => prev || (prodList[0]?.id ?? ''));
      setLogs(logRes.items);
      setTotalPages(logRes.meta.totalPages);
      setSummary(sumRes);
    } catch (err) {
      toast({
        title: 'Failed to load consumption logs',
        description: err instanceof ApiError ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [page, categoryFilter, startDate, endDate, search, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Number(quantity);
    if (!productId || !Number.isInteger(qtyNum) || qtyNum < 1) {
      toast({ title: 'Enter a valid product and positive quantity', variant: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/consumption', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          quantity: qtyNum,
          consumedAt: new Date(consumedAt).toISOString(),
          notes: notes.trim() || undefined,
        }),
      });
      toast({ title: 'Consumption logged', description: 'Dashboard analytics updated.', variant: 'success' });
      setQuantity('1');
      setNotes('');
      loadAll();
    } catch (err) {
      toast({
        title: 'Could not log consumption',
        description: err instanceof ApiError ? err.message : 'Validation failed',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    try {
      await apiFetch(`/consumption/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          quantity: Number(editQty),
          notes: editNotes,
        }),
      });
      toast({ title: 'Record updated', variant: 'success' });
      setEditing(null);
      loadAll();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await apiFetch(`/consumption/${deleting.id}`, { method: 'DELETE' });
      toast({ title: 'Record deleted', variant: 'success' });
      setDeleting(null);
      loadAll();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const selectedProduct = products.find((p) => p.id === productId);

  return (
    <AppShell portal="user">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Plastic Consumption Tracker</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Log single-use plastic products to quantify your footprint using database-configured weight estimates.
          </p>
        </div>

        {/* Period Totals */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-muted">Today</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {summary ? `${summary.daily.totalItems} items` : '—'}
              </p>
              <p className="text-xs text-emerald-700">
                {summary ? formatWeight(summary.daily.totalWeightGrams) : ''} estimated
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-muted">Last 7 Days</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {summary ? `${summary.weekly.totalItems} items` : '—'}
              </p>
              <p className="text-xs text-emerald-700">
                {summary ? formatWeight(summary.weekly.totalWeightGrams) : ''} estimated
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-muted">Last 30 Days</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {summary ? `${summary.monthly.totalItems} items` : '—'}
              </p>
              <p className="text-xs text-emerald-700">
                {summary ? formatWeight(summary.monthly.totalWeightGrams) : ''} estimated
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Add Consumption Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-600" />
              Record New Consumption Entry
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-5">
                <label className="mb-1.5 block text-xs font-medium text-ink">Plastic Product *</label>
                <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (~{p.estimatedWeightGrams}g / {p.unit})
                    </option>
                  ))}
                </Select>
                {selectedProduct && (
                  <p className="mt-1 text-[11px] text-ink-muted">{selectedProduct.description}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-ink">Quantity *</label>
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-ink">Date & Time *</label>
                <Input
                  type="datetime-local"
                  value={consumedAt}
                  onChange={(e) => setConsumedAt(e.target.value)}
                />
              </div>

              <div className="flex items-end md:col-span-2">
                <Button type="submit" className="w-full" loading={submitting}>
                  Save Entry
                </Button>
              </div>

              <div className="md:col-span-12">
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional context (e.g., Campus canteen, hostel event)"
                />
              </div>
            </form>
            <p className="mt-3 text-[11px] text-ink-muted">
              Note: Product weights are standardized database estimates unless verified measurements are available.
            </p>
          </CardContent>
        </Card>

        {/* History Table with Filters */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Consumption History</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
                <Input
                  className="pl-9 sm:w-52"
                  placeholder="Search product or note..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <Select
                className="sm:w-44"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Categories</option>
                {Object.entries(PLASTIC_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
              <Input
                type="date"
                aria-label="Filter from date"
                className="sm:w-36"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                type="date"
                aria-label="Filter to date"
                className="sm:w-36"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : logs.length === 0 ? (
              <EmptyState
                title="No matching consumption logs"
                description="Adjust your search or filters, or log a new plastic item above."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-surface-border text-xs font-semibold text-ink-muted">
                        <th className="py-3 pr-4">Product</th>
                        <th className="py-3 pr-4">Category</th>
                        <th className="py-3 pr-4">Qty</th>
                        <th className="py-3 pr-4">Est. Weight</th>
                        <th className="py-3 pr-4">Date (Local)</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {logs.map((log) => (
                        <tr key={log.id} className="hover:bg-surface-canvas">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-ink">{log.product.name}</p>
                            {log.notes && <p className="text-xs text-ink-muted">{log.notes}</p>}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge>{PLASTIC_CATEGORY_LABELS[log.product.category]}</Badge>
                          </td>
                          <td className="py-3 pr-4 tabular-nums">{log.quantity}</td>
                          <td className="py-3 pr-4 font-medium tabular-nums text-ink">
                            {formatWeight(log.totalWeightGrams)}
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-secondary">
                            {formatLocalDateTime(log.consumedAt)}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                aria-label="Edit record"
                                onClick={() => {
                                  setEditing(log);
                                  setEditQty(String(log.quantity));
                                  setEditNotes(log.notes ?? '');
                                }}
                                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete record"
                                onClick={() => setDeleting(log)}
                                className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-ink-muted">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Consumption Record"
        description={editing?.product.name}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Quantity</label>
            <Input
              type="number"
              min={1}
              max={500}
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Notes</label>
            <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Consumption Record?"
        description="This entry will be removed from your active analytics."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            Confirm Delete
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}
