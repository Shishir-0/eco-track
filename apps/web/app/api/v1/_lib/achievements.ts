import { NotificationType } from '@prisma/client';
import { dispatchNotification } from '@/lib/server/notifications';
import { prisma } from '@/lib/server/prisma';

/** Evaluate all achievement criteria for a user and award any newly unlocked achievements. */
export async function evaluateAndAwardAchievements(userId: string): Promise<string[]> {
  const [user, achievements, existing, completedChallenges, adoptionsCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.achievement.findMany(),
    prisma.userAchievement.findMany({ where: { userId } }),
    prisma.userChallenge.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.userAlternative.count({ where: { userId, status: 'ADOPTED' } }),
  ]);

  if (!user) return [];
  const alreadyOwned = new Set(existing.map((e) => e.achievementId));
  const newlyAwarded: string[] = [];

  for (const ach of achievements) {
    if (alreadyOwned.has(ach.id)) continue;

    let qualified = false;
    if (ach.criteriaType === 'POINTS' && user.sustainabilityPoints >= ach.criteriaThreshold) {
      qualified = true;
    } else if (ach.criteriaType === 'STREAK' && user.longestStreak >= ach.criteriaThreshold) {
      qualified = true;
    } else if (ach.criteriaType === 'CHALLENGES' && completedChallenges >= ach.criteriaThreshold) {
      qualified = true;
    } else if (ach.criteriaType === 'ADOPTIONS' && adoptionsCount >= ach.criteriaThreshold) {
      qualified = true;
    }

    if (qualified) {
      await prisma.$transaction(async (tx) => {
        await tx.userAchievement.create({
          data: { userId, achievementId: ach.id },
        });
        if (ach.pointsBonus > 0) {
          await tx.user.update({
            where: { id: userId },
            data: { sustainabilityPoints: { increment: ach.pointsBonus } },
          });
        }
      });

      await dispatchNotification({
        userId,
        type: NotificationType.ACHIEVEMENT_UNLOCKED,
        title: `Achievement Unlocked: ${ach.title}`,
        message: ach.description,
        metadata: { achievementId: ach.id, pointsBonus: ach.pointsBonus },
      });
      newlyAwarded.push(ach.id);
    }
  }

  return newlyAwarded;
}
