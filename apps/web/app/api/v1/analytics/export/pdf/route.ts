import { NextRequest, NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError } from '@/lib/server/http';
import { generateInstitutionPdfBuffer } from '@/lib/server/impact-engine';
import { parseDaysParam, resolveAnalyticsInstitutionId } from '../../../_lib/scope';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const sp = req.nextUrl.searchParams;
    const institutionId = await resolveAnalyticsInstitutionId(user, sp.get('institutionId'));
    const days = parseDaysParam(sp.get('days'));

    const pdfBuffer = await generateInstitutionPdfBuffer(institutionId, days);
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="ecotrack-sustainability-report.pdf"',
      },
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/analytics/export/pdf');
  }
}
