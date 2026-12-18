import { NextRequest, NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError } from '@/lib/server/http';
import { generateInstitutionCsvText } from '@/lib/server/impact-engine';
import { parseDaysParam, resolveAnalyticsInstitutionId } from '../../../_lib/scope';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const sp = req.nextUrl.searchParams;
    const institutionId = await resolveAnalyticsInstitutionId(user, sp.get('institutionId'));
    const days = parseDaysParam(sp.get('days'));

    const csv = await generateInstitutionCsvText(institutionId, days);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="ecotrack-sustainability-report.csv"',
      },
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/analytics/export/csv');
  }
}
