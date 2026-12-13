import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; deptId: string }> },
) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN]);
    const { id, deptId } = await context.params;
    if (actor.role === UserRole.INSTITUTION_ADMIN && actor.institutionId !== id) {
      throw new HttpError(403, 'Cannot manage departments of another institution');
    }
    const dept = await prisma.department.findFirst({ where: { id: deptId, institutionId: id } });
    if (!dept) throw new HttpError(404, 'Department not found');
    await prisma.department.delete({ where: { id: deptId } });
    return jsonOk({ message: 'Department deleted' });
  } catch (err) {
    return handleRouteError(err, '/api/v1/institutions/[id]/departments/[deptId]');
  }
}
