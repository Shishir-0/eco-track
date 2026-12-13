import { NextRequest } from 'next/server';
import { PlasticCategory, Prisma } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(500),
  consumedAt: z.string(),
  notes: z.string().max(300).optional(),
});

function validateConsumedAt(dateStr: string): Date {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, 'Invalid consumption date');
  if (date.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new HttpError(400, 'Consumption date cannot be in the future');
  }
  return date;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = createSchema.parse(await req.json());
    const consumedAt = validateConsumedAt(body.consumedAt);

    const product = await prisma.plasticProduct.findFirst({
      where: { id: body.productId, isActive: true },
    });
    if (!product) throw new HttpError(404, 'Plastic product not found or inactive');

    const unitWeightGrams = product.estimatedWeightGrams;
    const totalWeightGrams = Number((body.quantity * unitWeightGrams).toFixed(2));

    const created = await prisma.$transaction(async (tx) => {
      const log = await tx.consumptionLog.create({
        data: {
          userId: user.id,
          institutionId: user.institutionId,
          departmentId: user.departmentId,
          productId: product.id,
          quantity: body.quantity,
          unitWeightGrams,
          totalWeightGrams,
          consumedAt,
          notes: body.notes?.trim() || null,
        },
        include: { product: true },
      });

      const dbUser = await tx.user.findUnique({ where: { id: user.id } });
      if (dbUser) {
        const today = new Date().toISOString().slice(0, 10);
        const lastDay = dbUser.lastActivityDate?.toISOString().slice(0, 10) ?? null;
        if (lastDay !== today) {
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          const nextStreak = lastDay === yesterday ? dbUser.currentStreak + 1 : 1;
          await tx.user.update({
            where: { id: user.id },
            data: {
              currentStreak: nextStreak,
              longestStreak: Math.max(dbUser.longestStreak, nextStreak),
              lastActivityDate: new Date(),
              sustainabilityPoints: { increment: 5 },
            },
          });
        }
      }

      return log;
    });

    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/consumption');
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(sp.get('limit')) || 20));
    const category = sp.get('category') as PlasticCategory | null;
    const search = sp.get('search');
    const startDate = sp.get('startDate');
    const endDate = sp.get('endDate');
    const sortOrder = sp.get('sortOrder') === 'asc' ? 'asc' : 'desc';

    const where: Prisma.ConsumptionLogWhereInput = {
      userId: user.id,
      deletedAt: null,
      ...(category ? { product: { category } } : {}),
      ...(search
        ? {
            OR: [
              { product: { name: { contains: search, mode: 'insensitive' } } },
              { notes: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(startDate || endDate
        ? {
            consumedAt: {
              ...(startDate ? { gte: new Date(startDate) } : {}),
              ...(endDate ? { lte: new Date(endDate) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.consumptionLog.findMany({
        where,
        include: { product: true },
        orderBy: { consumedAt: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.consumptionLog.count({ where }),
    ]);

    return jsonOk({
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/consumption');
  }
}
