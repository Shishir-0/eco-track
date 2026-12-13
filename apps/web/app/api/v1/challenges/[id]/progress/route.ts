import { NextRequest } from 'next/server';
import {
  ChallengeLifecycleStatus,
  NotificationType,
  UserChallengeStatus,
} from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { dispatchNotification } from '@/lib/server/notifications';
import { prisma } from '@/lib/server/prisma';
import { evaluateAndAwardAchievements } from '../../../_lib/achievements';

const progressSchema = z.object({
  increment: z.coerce.number().int().min(1).max(5).optional().default(1),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id: challengeId } = await context.params;
    const rawBody = await req.json().catch(() => ({}));
    const body = progressSchema.parse(rawBody ?? {});

    const participation = await prisma.userChallenge.findUnique({
      where: { userId_challengeId: { userId: user.id, challengeId } },
      include: { challenge: true },
    });
    if (!participation) {
      throw new HttpError(404, 'Join the challenge before logging progress');
    }
    if (participation.status === UserChallengeStatus.COMPLETED) {
      throw new HttpError(409, 'Challenge already completed; duplicate reward claims are blocked');
    }
    if (
      participation.challenge.status !== ChallengeLifecycleStatus.ACTIVE ||
      participation.challenge.endsAt < new Date()
    ) {
      throw new HttpError(400, 'Challenge has ended');
    }

    // Prevent rapid repeat farming on multi-day challenges
    const todayKey = new Date().toISOString().slice(0, 10);
    if (
      participation.challenge.targetCount > 1 &&
      participation.lastLogDate?.toISOString().slice(0, 10) === todayKey
    ) {
      throw new HttpError(
        409,
        'Progress for this multi-day challenge has already been recorded today',
      );
    }

    // Verify backend-controlled rule if verificationRule requires segregation quiz pass
    if (participation.challenge.verificationRule === 'SEGREGATION_QUIZ_PASS') {
      const passedQuiz = await prisma.segregationQuizAttempt.findFirst({
        where: { userId: user.id, pointsEarned: { gt: 0 } },
      });
      if (!passedQuiz) {
        throw new HttpError(
          400,
          'Complete and pass the Waste Segregation Quiz first to verify this challenge',
        );
      }
    }

    const increment = Math.min(body.increment ?? 1, 1); // Server caps step to 1 per check-in
    const nextProgress = Math.min(
      participation.challenge.targetCount,
      participation.progressCount + increment,
    );
    const completedNow = nextProgress >= participation.challenge.targetCount;
    const pointsToAward = completedNow ? participation.challenge.pointsReward : 0;

    const updated = await prisma.$transaction(async (tx) => {
      const uc = await tx.userChallenge.update({
        where: { id: participation.id },
        data: {
          progressCount: nextProgress,
          lastLogDate: new Date(),
          status: completedNow
            ? UserChallengeStatus.COMPLETED
            : UserChallengeStatus.IN_PROGRESS,
          completedAt: completedNow ? new Date() : null,
          pointsAwarded: completedNow ? pointsToAward : 0,
        },
        include: { challenge: true },
      });

      if (completedNow && pointsToAward > 0) {
        await tx.user.update({
          where: { id: user.id },
          data: { sustainabilityPoints: { increment: pointsToAward } },
        });
      }

      return uc;
    });

    if (completedNow) {
      await dispatchNotification({
        userId: user.id,
        type: NotificationType.CHALLENGE_COMPLETED,
        title: `Challenge Completed: ${participation.challenge.title}`,
        message: `You earned ${pointsToAward} sustainability points.`,
        metadata: { challengeId, pointsAwarded: pointsToAward },
      });
      await evaluateAndAwardAchievements(user.id);
    }

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges/[id]/progress');
  }
}
