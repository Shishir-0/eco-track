import { NextRequest } from 'next/server';
import { PlasticCategory, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const updateSchema = z.object({
  name: z.string().optional(),
  targetCategory: z.nativeEnum(PlasticCategory).optional(),
  description: z.string().optional(),
  environmentalBenefit: z.string().optional(),
  estimatedCostRange: z.string().optional(),
  imageUrl: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);
    const { id } = await context.params;
    const existing = await prisma.alternative.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, 'Alternative not found');
    const body = updateSchema.parse(await req.json());
    const updated = await prisma.alternative.update({ where: { id }, data: body });
    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives/[id]');
  }
}
