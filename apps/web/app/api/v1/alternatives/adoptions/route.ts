import { NextRequest } from 'next/server';
import { AdoptionStatus } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const adoptSchema = z.object({
  alternativeId: z.string().uuid(),
  status: z.nativeEnum(AdoptionStatus).optional(),
  notes: z.string().max(300).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const list = await prisma.userAlternative.findMany({
      where: { userId: user.id },
      include: { alternative: true },
      orderBy: { updatedAt: 'desc' },
    });
    return jsonOk(list);
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives/adoptions');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = adoptSchema.parse(await req.json());
    const alt = await prisma.alternative.findFirst({
      where: { id: body.alternativeId, isActive: true },
    });
    if (!alt) throw new HttpError(404, 'Sustainable alternative not found');

    const status = body.status ?? AdoptionStatus.ADOPTED;
    const saved = await prisma.userAlternative.upsert({
      where: { userId_alternativeId: { userId: user.id, alternativeId: body.alternativeId } },
      update: {
        status,
        adoptedAt: status === AdoptionStatus.ADOPTED ? new Date() : null,
        notes: body.notes?.trim() || null,
      },
      create: {
        userId: user.id,
        alternativeId: body.alternativeId,
        status,
        adoptedAt: status === AdoptionStatus.ADOPTED ? new Date() : null,
        notes: body.notes?.trim() || null,
      },
      include: { alternative: true },
    });
    return jsonOk(saved, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives/adoptions');
  }
}
