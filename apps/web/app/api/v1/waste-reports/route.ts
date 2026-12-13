import { NextRequest } from 'next/server';
import { PlasticCategory, Prisma, UserRole, WasteReportStatus } from '@prisma/client';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  category: z.nativeEnum(PlasticCategory),
  description: z.string().min(5).max(600),
  photoUrl: z.string().optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  addressText: z.string().max(250).optional(),
  reportedAt: z.string().optional(),
});

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = createSchema.parse(await req.json());
    const reportedAt = body.reportedAt ? new Date(body.reportedAt) : new Date();
    if (Number.isNaN(reportedAt.getTime()) || reportedAt.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new HttpError(400, 'Invalid report timestamp');
    }

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    let hasDuplicate = false;

    try {
      const nearby = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM waste_reports
        WHERE category = ${body.category}::"PlasticCategory"
          AND status NOT IN ('REJECTED', 'CANCELLED', 'RESOLVED')
          AND reported_at >= ${twoHoursAgo}
          AND location_point IS NOT NULL
          AND ST_DWithin(
            location_point,
            ST_SetSRID(ST_MakePoint(${body.longitude}, ${body.latitude}), 4326)::geography,
            35
          )
        LIMIT 1
      `;
      hasDuplicate = nearby.length > 0;
    } catch {
      // Portable fallback if PostGIS extension is absent on a managed provider
      const recentActive = await prisma.wasteReport.findMany({
        where: {
          category: body.category,
          status: { notIn: ['REJECTED', 'CANCELLED', 'RESOLVED'] },
          reportedAt: { gte: twoHoursAgo },
        },
        select: { latitude: true, longitude: true },
      });
      hasDuplicate = recentActive.some(
        (r) => haversineMeters(r.latitude, r.longitude, body.latitude, body.longitude) <= 35,
      );
    }

    if (hasDuplicate) {
      throw new HttpError(
        409,
        'A similar active waste report already exists within 35 meters of this location.',
      );
    }

    const report = await prisma.$transaction(async (tx) => {
      const created = await tx.wasteReport.create({
        data: {
          reporterId: user.id,
          institutionId: user.institutionId,
          category: body.category,
          description: body.description.trim(),
          photoUrl: body.photoUrl ?? null,
          latitude: body.latitude,
          longitude: body.longitude,
          addressText: body.addressText?.trim() || null,
          reportedAt,
          status: WasteReportStatus.SUBMITTED,
        },
      });

      try {
        await tx.$executeRaw`
          UPDATE waste_reports
          SET location_point = ST_SetSRID(ST_MakePoint(${body.longitude}, ${body.latitude}), 4326)::geography
          WHERE id = ${created.id}
        `;
      } catch {
        // Ignore when PostGIS extension is unavailable
      }

      await tx.wasteReportUpdate.create({
        data: {
          reportId: created.id,
          actorId: user.id,
          fromStatus: null,
          toStatus: WasteReportStatus.SUBMITTED,
          comment: 'Report submitted by user',
        },
      });
      return created;
    });

    await writeAuditLog({
      actorId: user.id,
      institutionId: user.institutionId,
      action: 'WASTE_REPORT_CREATED',
      entityType: 'WasteReport',
      entityId: report.id,
    });

    return jsonOk(report, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/waste-reports');
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(sp.get('limit')) || 20));
    const status = sp.get('status') as WasteReportStatus | null;
    const category = sp.get('category') as PlasticCategory | null;
    const search = sp.get('search');

    const where: Prisma.WasteReportWhereInput = {
      ...(user.role === UserRole.USER ? { reporterId: user.id } : {}),
      ...(user.role === UserRole.INSTITUTION_ADMIN
        ? { institutionId: user.institutionId ?? '__none__' }
        : {}),
      ...(status ? { status } : {}),
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { description: { contains: search, mode: 'insensitive' } },
              { addressText: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.wasteReport.findMany({
        where,
        include: {
          reporter: { select: { id: true, firstName: true, lastName: true, email: true } },
          updates: { orderBy: { createdAt: 'asc' } },
        },
        orderBy: { reportedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.wasteReport.count({ where }),
    ]);

    return jsonOk({
      items,
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/waste-reports');
  }
}
