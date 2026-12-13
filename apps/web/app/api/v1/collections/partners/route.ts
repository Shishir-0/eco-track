import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const partners = await prisma.user.findMany({
      where: { role: UserRole.WASTE_PARTNER, isActive: true, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, email: true },
      orderBy: { firstName: 'asc' },
    });

    return jsonOk(partners);
  } catch (err) {
    return handleRouteError(err, '/api/v1/collections/partners');
  }
}
