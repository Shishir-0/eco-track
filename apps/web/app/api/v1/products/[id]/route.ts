import { NextRequest } from 'next/server';
import { PlasticCategory, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const updateSchema = z.object({
  name: z.string().optional(),
  category: z.nativeEnum(PlasticCategory).optional(),
  estimatedWeightGrams: z.number().min(0.1).optional(),
  unit: z.string().optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
  weightChangeReason: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);
    const { id } = await context.params;

    const product = await prisma.plasticProduct.findUnique({ where: { id } });
    if (!product) throw new HttpError(404, 'Product not found');
    if (
      actor.role === UserRole.INSTITUTION_ADMIN &&
      product.institutionId !== null &&
      product.institutionId !== actor.institutionId
    ) {
      throw new HttpError(403, 'Cannot modify another institution product');
    }

    const body = updateSchema.parse(await req.json());
    const updated = await prisma.$transaction(async (tx) => {
      if (
        body.estimatedWeightGrams !== undefined &&
        body.estimatedWeightGrams !== product.estimatedWeightGrams
      ) {
        await tx.productWeightHistory.create({
          data: {
            productId: product.id,
            previousWeightGrams: product.estimatedWeightGrams,
            newWeightGrams: body.estimatedWeightGrams,
            changedByUserId: actor.id,
            reason: body.weightChangeReason ?? 'Catalogue estimate updated by administrator',
          },
        });
      }
      return tx.plasticProduct.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name.trim() } : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.estimatedWeightGrams !== undefined
            ? { estimatedWeightGrams: body.estimatedWeightGrams }
            : {}),
          ...(body.unit !== undefined ? { unit: body.unit.trim() } : {}),
          ...(body.description !== undefined ? { description: body.description.trim() } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/products/[id]');
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);
    const { id } = await context.params;
    const product = await prisma.plasticProduct.findUnique({ where: { id } });
    if (!product) throw new HttpError(404, 'Product not found');
    if (actor.role === UserRole.INSTITUTION_ADMIN && product.institutionId !== actor.institutionId) {
      throw new HttpError(403, 'Cannot deactivate another institution or global product');
    }
    const updated = await prisma.plasticProduct.update({
      where: { id },
      data: { isActive: false },
    });
    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/products/[id]');
  }
}
