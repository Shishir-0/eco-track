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

    const reports = await prisma.wasteReport.findMany({
      where: scopedInstId ? { institutionId: scopedInstId } : {},
      include: {
        reporter: { select: { id: true, firstName: true, lastName: true, email: true } },
        institution: { select: { id: true, name: true } },
      },
      orderBy: { reportedAt: 'desc' },
      take: 100,
    });

    return jsonOk(reports);
  } catch (err) {
    return handleRouteError(err, '/api/v1/admin/reports');
  }
}
