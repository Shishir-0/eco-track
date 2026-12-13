import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const [all, unlocked] = await Promise.all([
      prisma.achievement.findMany({ orderBy: { criteriaThreshold: 'asc' } }),
      prisma.userAchievement.findMany({ where: { userId: user.id } }),
    ]);

    const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u]));
    return jsonOk(
      all.map((a) => ({
        ...a,
        unlocked: unlockedMap.has(a.id),
        awardedAt: unlockedMap.get(a.id)?.awardedAt ?? null,
      })),
    );
  } catch (err) {
    return handleRouteError(err, '/api/v1/achievements');
  }
}
