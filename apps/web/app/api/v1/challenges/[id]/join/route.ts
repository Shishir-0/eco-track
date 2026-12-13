import { NextRequest } from 'next/server';
import { ChallengeLifecycleStatus, UserChallengeStatus } from '@prisma/client';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id: challengeId } = await context.params;

    const challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) {
      throw new HttpError(404, 'Challenge not found');
    }
    if (challenge.status !== ChallengeLifecycleStatus.ACTIVE || challenge.endsAt < new Date()) {
      throw new HttpError(400, 'Challenge is not currently active');
    }
    if (challenge.institutionId && challenge.institutionId !== user.institutionId) {
      throw new HttpError(403, 'This challenge belongs to another institution');
    }

    const existing = await prisma.userChallenge.findUnique({
      where: { userId_challengeId: { userId: user.id, challengeId } },
    });
    if (existing) {
      throw new HttpError(409, 'You have already joined this challenge');
    }

    const participation = await prisma.userChallenge.create({
      data: {
        userId: user.id,
        challengeId,
        progressCount: 0,
        status: UserChallengeStatus.IN_PROGRESS,
      },
      include: { challenge: true },
    });

    return jsonOk(participation, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges/[id]/join');
  }
}
