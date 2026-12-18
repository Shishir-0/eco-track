import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  role: z.nativeEnum(UserRole).optional(),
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

    if (id === user.id && (body.isActive === false || (body.role && body.role !== user.role))) {
      throw new HttpError(400, 'You cannot deactivate or demote your own administrator account');
    }

    const target = await prisma.user.findUnique({
      where: { id },
      include: { userInstitutions: true },
    });
    if (!target) {
      throw new HttpError(404, 'User not found');
    }

    if (user.role === UserRole.INSTITUTION_ADMIN) {
      const inSameInst = target.userInstitutions.some(
        (ui) => ui.institutionId === user.institutionId,
      );
      if (!inSameInst) {
        throw new HttpError(403, 'Cannot manage users outside your institution');
      }
      if (body.role === UserRole.SUPER_ADMIN) {
        throw new HttpError(403, 'Only Super Admins can assign SUPER_ADMIN role');
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.role !== undefined ? { role: body.role } : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
      },
    });

    await writeAuditLog({
      actorId: user.id,
      institutionId: user.institutionId,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'User',
      entityId: id,
      details: { ...body },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/admin/users/[id]');
  }
}
