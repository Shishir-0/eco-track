import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const updateSchema = z.object({
  productId: z.string().uuid().optional(),
  quantity: z.coerce.number().int().min(1).max(500).optional(),
  consumedAt: z.string().optional(),
  notes: z.string().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const existing = await prisma.consumptionLog.findFirst({
      where: { id, deletedAt: null },
      include: { product: true },
    });
    if (!existing) throw new HttpError(404, 'Consumption record not found');
    if (existing.userId !== user.id) {
      throw new HttpError(403, 'You can only edit your own consumption logs');
    }

    const body = updateSchema.parse(await req.json());
    let product = existing.product;
    let unitWeightGrams = existing.unitWeightGrams;
    if (body.productId && body.productId !== existing.productId) {
      const nextProd = await prisma.plasticProduct.findFirst({
        where: { id: body.productId, isActive: true },
      });
      if (!nextProd) throw new HttpError(404, 'Selected product not found');
      product = nextProd;
      unitWeightGrams = nextProd.estimatedWeightGrams;
    }

    const quantity = body.quantity ?? existing.quantity;
    let consumedAt = existing.consumedAt;
    if (body.consumedAt) {
      consumedAt = new Date(body.consumedAt);
      if (Number.isNaN(consumedAt.getTime()) || consumedAt.getTime() > Date.now() + 5 * 60 * 1000) {
        throw new HttpError(400, 'Invalid consumption date');
      }
    }

    const updated = await prisma.consumptionLog.update({
      where: { id },
      data: {
        productId: product.id,
        quantity,
        unitWeightGrams,
        totalWeightGrams: Number((quantity * unitWeightGrams).toFixed(2)),
        consumedAt,
        notes: body.notes !== undefined ? body.notes.trim() || null : existing.notes,
      },
      include: { product: true },
    });
    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/consumption/[id]');
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const existing = await prisma.consumptionLog.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new HttpError(404, 'Consumption record not found');
    if (existing.userId !== user.id) {
      throw new HttpError(403, 'You can only delete your own consumption logs');
    }
    await prisma.consumptionLog.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return jsonOk({ message: 'Consumption record deleted' });
  } catch (err) {
    return handleRouteError(err, '/api/v1/consumption/[id]');
  }
}
