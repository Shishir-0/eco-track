import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const updateSchema = z.object({
  name: z.string().optional(),
  type: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN]);
    const { id } = await context.params;
    if (actor.role === UserRole.INSTITUTION_ADMIN && actor.institutionId !== id) {
      throw new HttpError(403, 'Cannot modify another institution');
    }
    const inst = await prisma.institution.findUnique({ where: { id } });
    if (!inst) throw new HttpError(404, 'Institution not found');

    const body = updateSchema.parse(await req.json());
    const updated = await prisma.institution.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.city !== undefined ? { city: body.city } : {}),
        ...(body.state !== undefined ? { state: body.state } : {}),
        ...(body.isActive !== undefined && actor.role === UserRole.SUPER_ADMIN
          ? { isActive: body.isActive }
          : {}),
      },
    });
    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/institutions/[id]');
  }
}
