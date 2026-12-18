import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { getInstitutionImpactAnalytics } from '@/lib/server/impact-engine';
import { parseDaysParam, resolveAnalyticsInstitutionId } from '../../_lib/scope';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const sp = req.nextUrl.searchParams;
    const institutionId = await resolveAnalyticsInstitutionId(user, sp.get('institutionId'));
    const days = parseDaysParam(sp.get('days'));
    const departmentId = sp.get('departmentId') || undefined;

    const data = await getInstitutionImpactAnalytics(institutionId, days, departmentId);
    return jsonOk(data);
  } catch (err) {
    return handleRouteError(err, '/api/v1/analytics/institution');
  }
}
