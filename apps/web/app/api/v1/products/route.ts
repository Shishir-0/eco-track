import { NextRequest } from 'next/server';
import { PlasticCategory, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  name: z.string().min(2).max(120),
  category: z.nativeEnum(PlasticCategory),
  estimatedWeightGrams: z.number().min(0.1),
  unit: z.string().optional(),
  description: z.string().min(3),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const category = req.nextUrl.searchParams.get('category') as PlasticCategory | null;
    const search = req.nextUrl.searchParams.get('search');
    const includeInactive = req.nextUrl.searchParams.get('includeInactive') === 'true';

    const list = await prisma.plasticProduct.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(category ? { category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
        OR: [{ institutionId: null }, ...(user.institutionId ? [{ institutionId: user.institutionId }] : [])],
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
    return jsonOk(list);
  } catch (err) {
    return handleRouteError(err, '/api/v1/products');
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);
    const body = createSchema.parse(await req.json());

    const created = await prisma.plasticProduct.create({
      data: {
        name: body.name.trim(),
        category: body.category,
        estimatedWeightGrams: body.estimatedWeightGrams,
        unit: body.unit?.trim() || 'piece',
        description: body.description.trim(),
        institutionId: actor.role === UserRole.INSTITUTION_ADMIN ? actor.institutionId : null,
      },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/products');
  }
}
