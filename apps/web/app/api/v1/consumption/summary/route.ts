import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { computePlasticWeightAndCount } from '@/lib/server/impact-engine';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const now = new Date();
    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const weekAgo = new Date(now.getTime() - 7 * 86400000);
    const monthAgo = new Date(now.getTime() - 30 * 86400000);

    const [dailyLogs, weeklyLogs, monthlyLogs] = await Promise.all([
      prisma.consumptionLog.findMany({
        where: { userId: user.id, deletedAt: null, consumedAt: { gte: startOfToday } },
        include: { product: true },
      }),
      prisma.consumptionLog.findMany({
        where: { userId: user.id, deletedAt: null, consumedAt: { gte: weekAgo } },
        include: { product: true },
      }),
      prisma.consumptionLog.findMany({
        where: { userId: user.id, deletedAt: null, consumedAt: { gte: monthAgo } },
        include: { product: true },
      }),
    ]);

    return jsonOk({
      daily: computePlasticWeightAndCount(dailyLogs),
      weekly: computePlasticWeightAndCount(weeklyLogs),
      monthly: computePlasticWeightAndCount(monthlyLogs),
      methodologyNote:
        'All weights are computed as W = Σ(Qi × Mi) from snapshotted product estimates.',
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/consumption/summary');
  }
}
