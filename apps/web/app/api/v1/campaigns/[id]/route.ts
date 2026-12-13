import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const patchSchema = z.object({
  status: z.string().optional(),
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

    const camp = await prisma.campaign.findUnique({ where: { id } });
    if (!camp) {
      throw new HttpError(404, 'Campaign not found');
    }
    if (user.role === UserRole.INSTITUTION_ADMIN && camp.institutionId !== user.institutionId) {
      throw new HttpError(403, 'Cross-institution campaign access denied');
    }

    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.title !== undefined ? { title: body.title.trim() } : {}),
        ...(body.description !== undefined ? { description: body.description.trim() } : {}),
      },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/campaigns/[id]');
  }
}
