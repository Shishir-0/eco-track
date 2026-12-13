import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET() {
  try {
    const [
      institutionsCount,
      totalLogs,
      demoLogs,
      realLogs,
      verifiedCollections,
      demoCollections,
      realCollections,
      totalAdoptions,
      totalReports,
    ] = await Promise.all([
      prisma.institution.count({ where: { isActive: true } }),
      prisma.consumptionLog.aggregate({
        where: { deletedAt: null },
        _sum: { quantity: true, totalWeightGrams: true },
      }),
      prisma.consumptionLog.count({ where: { deletedAt: null, isDemoData: true } }),
      prisma.consumptionLog.count({ where: { deletedAt: null, isDemoData: false } }),
      prisma.collectionRecord.aggregate({
        where: { verifiedAt: { not: null } },
        _sum: { actualWeightKg: true },
        _count: { _all: true },
      }),
      prisma.collectionAssignment.count({ where: { isDemoData: true } }),
      prisma.collectionAssignment.count({ where: { isDemoData: false } }),
      prisma.userAlternative.count({ where: { status: 'ADOPTED' } }),
      prisma.wasteReport.count(),
    ]);

    const containsSeedData = demoLogs > 0 || demoCollections > 0;

    return jsonOk({
      dataClassification:
        realLogs === 0 && realCollections === 0 && containsSeedData
          ? 'SAMPLE_SEED_DATA'
          : containsSeedData
            ? 'COMBINED_REAL_AND_DEMO_SEED'
            : 'LIVE_PRODUCTION_DATA',
      institutionsActive: institutionsCount,
      estimatedPlasticItemsTracked: totalLogs._sum.quantity ?? 0,
      estimatedPlasticWeightKg: Number(((totalLogs._sum.totalWeightGrams ?? 0) / 1000).toFixed(2)),
      verifiedCollectedWasteKg: Number((verifiedCollections._sum.actualWeightKg ?? 0).toFixed(2)),
      verifiedCollectionsCount: verifiedCollections._count._all,
      reusableAlternativesAdopted: totalAdoptions,
      wasteReportsSubmitted: totalReports,
      disclosure: containsSeedData
        ? 'Includes clearly tagged demonstration seed records alongside live database entries.'
        : 'Derived strictly from verified live database records.',
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/analytics/impact');
  }
}
