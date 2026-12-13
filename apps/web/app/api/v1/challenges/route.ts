import { NextRequest } from 'next/server';
import {
  ChallengeFrequency,
  ChallengeLifecycleStatus,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(5),
  frequency: z.nativeEnum(ChallengeFrequency),
  targetCount: z.coerce.number().int().min(1).max(365),
  pointsReward: z.coerce.number().int().min(5).max(500),
  startsAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startsAt date'),
  endsAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid endsAt date'),
  verificationRule: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const now = new Date();

    // Auto-expire past challenges cleanly
    await prisma.challenge.updateMany({
      where: { status: ChallengeLifecycleStatus.ACTIVE, endsAt: { lt: now } },
      data: { status: ChallengeLifecycleStatus.EXPIRED },
    });

    const [challenges, userEntries] = await Promise.all([
      prisma.challenge.findMany({
        where: {
          OR: [
            { institutionId: null },
            ...(user.institutionId ? [{ institutionId: user.institutionId }] : []),
          ],
        },
        orderBy: [{ status: 'asc' }, { endsAt: 'asc' }],
      }),
      prisma.userChallenge.findMany({
        where: { userId: user.id },
      }),
    ]);

    const userMap = new Map(userEntries.map((u) => [u.challengeId, u]));
    return jsonOk(
      challenges.map((ch) => ({
        ...ch,
        userParticipation: userMap.get(ch.id) ?? null,
      })),
    );
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const body = createSchema.parse(await req.json());
    const created = await prisma.challenge.create({
      data: {
        institutionId: user.role === UserRole.INSTITUTION_ADMIN ? user.institutionId : null,
        title: body.title.trim(),
        description: body.description.trim(),
        frequency: body.frequency,
        targetCount: body.targetCount,
        pointsReward: body.pointsReward,
        status: ChallengeLifecycleStatus.ACTIVE,
        verificationRule: body.verificationRule ?? 'ACTIVITY_OR_CHECKIN',
        startsAt: new Date(body.startsAt),
        endsAt: new Date(body.endsAt),
      },
    });

    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges');
  }
}
