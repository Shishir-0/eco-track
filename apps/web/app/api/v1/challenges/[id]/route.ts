import { NextRequest } from 'next/server';
import { ChallengeLifecycleStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const patchSchema = z.object({
  status: z.nativeEnum(ChallengeLifecycleStatus).optional(),
  title: z.string().optional(),
  description: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());

    const ch = await prisma.challenge.findUnique({ where: { id } });
    if (!ch) {
      throw new HttpError(404, 'Challenge not found');
    }
    if (user.role === UserRole.INSTITUTION_ADMIN && ch.institutionId !== user.institutionId) {
      throw new HttpError(403, 'Cannot modify another institution challenge');
    }

    const updated = await prisma.challenge.update({
      where: { id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(body.description !== undefined ? { description: body.description.trim() } : {}),
      },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges/[id]');
  }
}
