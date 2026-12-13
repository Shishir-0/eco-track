import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';
import { resolveAdminInstitutionScope } from '../../_lib/scope';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const scopedInstId = resolveAdminInstitutionScope(
      user,
      req.nextUrl.searchParams.get('institutionId'),
    );

    const collections = await prisma.collectionAssignment.findMany({
      where: scopedInstId ? { institutionId: scopedInstId } : {},
      include: {
        partner: { select: { id: true, firstName: true, lastName: true, email: true } },
        institution: { select: { id: true, name: true } },
        collectionRecord: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return jsonOk(collections);
  } catch (err) {
    return handleRouteError(err, '/api/v1/admin/collections');
  }
}
