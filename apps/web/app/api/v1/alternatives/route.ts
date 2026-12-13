import { NextRequest } from 'next/server';
import { PlasticCategory, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  name: z.string().min(2),
  targetCategory: z.nativeEnum(PlasticCategory),
  description: z.string().min(2),
  environmentalBenefit: z.string().min(2),
  estimatedCostRange: z.string().optional(),
  imageUrl: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const category = req.nextUrl.searchParams.get('category') as PlasticCategory | null;
    const search = req.nextUrl.searchParams.get('search');

    const list = await prisma.alternative.findMany({
      where: {
        isActive: true,
        ...(category ? { targetCategory: category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ targetCategory: 'asc' }, { name: 'asc' }],
    });
    return jsonOk(list);
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives');
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);
    const body = createSchema.parse(await req.json());
    const created = await prisma.alternative.create({
      data: {
        name: body.name.trim(),
        targetCategory: body.targetCategory,
        description: body.description.trim(),
        environmentalBenefit: body.environmentalBenefit.trim(),
        estimatedCostRange: body.estimatedCostRange?.trim() || null,
        imageUrl: body.imageUrl?.trim() || null,
      },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives');
  }
}
