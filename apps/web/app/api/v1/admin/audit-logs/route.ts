import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const logs = await prisma.auditLog.findMany({
      where:
        user.role === UserRole.SUPER_ADMIN
          ? {}
          : { institutionId: user.institutionId ?? '__none__' },
      include: {
        actor: { select: { id: true, email: true, firstName: true, lastName: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return jsonOk(logs);
  } catch (err) {
    return handleRouteError(err, '/api/v1/admin/audit-logs');
  }
}
