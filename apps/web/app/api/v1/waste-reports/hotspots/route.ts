import { NextRequest } from 'next/server';
import { Prisma, UserRole } from '@prisma/client';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const instFilter =
      user.role === UserRole.SUPER_ADMIN
        ? Prisma.empty
        : user.institutionId
          ? Prisma.sql`AND institution_id = ${user.institutionId}`
          : Prisma.sql`AND reporter_id = ${user.id}`;

    const clusters = await prisma.$queryRaw<
      Array<{ grid_lat: number; grid_lng: number; report_count: bigint; active_count: bigint }>
    >`
      SELECT
        ROUND(latitude::numeric, 3)::float AS grid_lat,
        ROUND(longitude::numeric, 3)::float AS grid_lng,
        COUNT(*) AS report_count,
        COUNT(*) FILTER (WHERE status NOT IN ('RESOLVED', 'REJECTED', 'CANCELLED')) AS active_count
      FROM waste_reports
      WHERE 1=1 ${instFilter}
      GROUP BY grid_lat, grid_lng
      ORDER BY report_count DESC
      LIMIT 25
    `;

    return jsonOk(
      clusters.map((c) => ({
        latitude: c.grid_lat,
        longitude: c.grid_lng,
        reportCount: Number(c.report_count),
        activeCount: Number(c.active_count),
      })),
    );
  } catch (err) {
    return handleRouteError(err, '/api/v1/waste-reports/hotspots');
  }
}
