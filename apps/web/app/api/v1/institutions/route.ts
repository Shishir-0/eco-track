import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { ensureProductionCatalog } from '@/lib/server/bootstrap-catalog';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().min(2).max(150),
  slug: z.string().min(2).max(80),
  type: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  country: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export async function GET() {
  try {
    await ensureProductionCatalog(prisma);
    const list = await prisma.institution.findMany({
      where: { isActive: true },
      include: {
        departments: { orderBy: { name: 'asc' } },
        _count: { select: { userInstitutions: true } },
      },
      orderBy: { name: 'asc' },
    });
    return jsonOk(list);
  } catch (err) {
    return handleRouteError(err, '/api/v1/institutions');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.SUPER_ADMIN]);
    const body = createSchema.parse(await req.json());
    const slug = body.slug.trim().toLowerCase();
    const existing = await prisma.institution.findUnique({ where: { slug } });
    if (existing) throw new HttpError(409, 'Institution slug already exists');

    const created = await prisma.institution.create({
      data: {
        name: body.name.trim(),
        slug,
        type: body.type ?? 'COLLEGE',
        city: body.city.trim(),
        state: body.state.trim(),
        country: body.country ?? 'India',
        latitude: body.latitude ?? null,
        longitude: body.longitude ?? null,
      },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/institutions');
  }
}
