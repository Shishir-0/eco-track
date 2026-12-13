import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  bannerUrl: z.string().optional(),
  startsAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startsAt date'),
  endsAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid endsAt date'),
  targetGoal: z.string().min(1),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const campaigns = await prisma.campaign.findMany({
      where:
        user.role === UserRole.SUPER_ADMIN
          ? {}
          : { institutionId: user.institutionId ?? '__none__' },
      include: { institution: { select: { id: true, name: true } } },
      orderBy: { startsAt: 'desc' },
    });
    return jsonOk(campaigns);
  } catch (err) {
    return handleRouteError(err, '/api/v1/campaigns');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    if (!user.institutionId) {
      throw new HttpError(403, 'Institution membership required to create campaigns');
    }

    const body = createSchema.parse(await req.json());
    const created = await prisma.campaign.create({
      data: {
        institutionId: user.institutionId,
        createdById: user.id,
        title: body.title.trim(),
        description: body.description.trim(),
        bannerUrl: body.bannerUrl ?? null,
        startsAt: new Date(body.startsAt),
        endsAt: new Date(body.endsAt),
        targetGoal: body.targetGoal.trim(),
      },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/campaigns');
  }
}
