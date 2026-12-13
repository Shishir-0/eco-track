import { NextRequest } from 'next/server';
import { AdoptionStatus, PlasticCategory } from '@prisma/client';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
    const [recentLogs, alternatives, userAdoptions] = await Promise.all([
      prisma.consumptionLog.findMany({
        where: { userId: user.id, deletedAt: null, consumedAt: { gte: thirtyDaysAgo } },
        include: { product: true },
      }),
      prisma.alternative.findMany({ where: { isActive: true } }),
      prisma.userAlternative.findMany({ where: { userId: user.id } }),
    ]);

    const categoryFrequency = new Map<PlasticCategory, { count: number; weightGrams: number }>();
    for (const log of recentLogs) {
      const prev = categoryFrequency.get(log.product.category) ?? { count: 0, weightGrams: 0 };
      prev.count += log.quantity;
      prev.weightGrams += log.totalWeightGrams;
      categoryFrequency.set(log.product.category, prev);
    }

    const adoptionMap = new Map(userAdoptions.map((a) => [a.alternativeId, a]));

    const ranked = alternatives
      .map((alt) => {
        const usage = categoryFrequency.get(alt.targetCategory) ?? { count: 0, weightGrams: 0 };
        const existing = adoptionMap.get(alt.id);
        const isAdopted = existing?.status === AdoptionStatus.ADOPTED;
        const score = (isAdopted ? -10000 : 0) + usage.count * 10 + usage.weightGrams * 0.1;

        return {
          alternative: alt,
          adoptionStatus: existing?.status ?? null,
          adoptionId: existing?.id ?? null,
          matchedCategoryCount: usage.count,
          matchedCategoryWeightGrams: Number(usage.weightGrams.toFixed(1)),
          reason:
            usage.count > 0
              ? `Based on ${usage.count} logged ${alt.targetCategory.toLowerCase().replace(/_/g, ' ')} items in the last 30 days`
              : 'General sustainable habit alternative',
          score,
        };
      })
      .sort((a, b) => b.score - a.score);

    return jsonOk({
      recommendations: ranked.filter((r) => r.adoptionStatus !== AdoptionStatus.ADOPTED),
      allRanked: ranked,
      methodologyNote:
        'Adopting an alternative records habit intent; avoided plastic is measured strictly against logged consumption baseline changes.',
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives/recommendations');
  }
}
