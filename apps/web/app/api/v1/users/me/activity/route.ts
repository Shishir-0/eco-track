import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const [logs, reports, completedChallenges, achievements] = await Promise.all([
      prisma.consumptionLog.findMany({
        where: { userId: user.id, deletedAt: null },
        include: { product: true },
        orderBy: { consumedAt: 'desc' },
        take: 6,
      }),
      prisma.wasteReport.findMany({
        where: { reporterId: user.id },
        orderBy: { reportedAt: 'desc' },
        take: 4,
      }),
      prisma.userChallenge.findMany({
        where: { userId: user.id, status: 'COMPLETED' },
        include: { challenge: true },
        orderBy: { completedAt: 'desc' },
        take: 4,
      }),
      prisma.userAchievement.findMany({
        where: { userId: user.id },
        include: { achievement: true },
        orderBy: { awardedAt: 'desc' },
        take: 4,
      }),
    ]);

    const feed = [
      ...logs.map((l) => ({
        id: `log-${l.id}`,
        type: 'CONSUMPTION_LOG',
        title: `Logged ${l.quantity}x ${l.product.name}`,
        subtitle: `${l.totalWeightGrams.toFixed(1)}g estimated plastic`,
        timestamp: l.consumedAt.toISOString(),
      })),
      ...reports.map((r) => ({
        id: `report-${r.id}`,
        type: 'WASTE_REPORT',
        title: `Waste report (${r.category})`,
        subtitle: `Status: ${r.status}`,
        timestamp: r.reportedAt.toISOString(),
      })),
      ...completedChallenges.map((c) => ({
        id: `challenge-${c.id}`,
        type: 'CHALLENGE_COMPLETED',
        title: `Completed "${c.challenge.title}"`,
        subtitle: `+${c.pointsAwarded} points`,
        timestamp: (c.completedAt ?? c.updatedAt).toISOString(),
      })),
      ...achievements.map((a) => ({
        id: `achievement-${a.id}`,
        type: 'ACHIEVEMENT_UNLOCKED',
        title: `Unlocked "${a.achievement.title}"`,
        subtitle: a.achievement.description,
        timestamp: a.awardedAt.toISOString(),
      })),
    ];

    return jsonOk(
      feed
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 12),
    );
  } catch (err) {
    return handleRouteError(err, '/api/v1/users/me/activity');
  }
}
