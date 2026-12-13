import { Injectable } from '@nestjs/common';
import { PeriodType, PlasticCategory } from '@prisma/client';
import {
  CategoryBreakdownItem,
  MetricEnvelope,
  PLASTIC_CATEGORY_LABELS,
  PlasticCategory as SharedPlasticCategory,
} from '@ecotrack/shared';
import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class ImpactEngineService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Computes W = Σ(Qi × Mi) using snapshotted unitWeightGrams on each consumption log
   * so historical calculations remain immutable when product catalogue estimates change.
   */
  computePlasticWeightAndCount(
    logs: Array<{
      quantity: number;
      unitWeightGrams: number;
      totalWeightGrams: number;
      product: { category: PlasticCategory };
    }>,
  ) {
    let totalItems = 0;
    let totalWeightGrams = 0;

    const categoryMap = new Map<PlasticCategory, { itemCount: number; weightGrams: number }>();

    for (const log of logs) {
      const logWeight = log.quantity * log.unitWeightGrams;
      totalItems += log.quantity;
      totalWeightGrams += logWeight;

      const existing = categoryMap.get(log.product.category) ?? { itemCount: 0, weightGrams: 0 };
      existing.itemCount += log.quantity;
      existing.weightGrams += logWeight;
      categoryMap.set(log.product.category, existing);
    }

    const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryMap.entries())
      .map(([category, stats]) => ({
        category: category as unknown as SharedPlasticCategory,
        label: PLASTIC_CATEGORY_LABELS[category as unknown as keyof typeof PLASTIC_CATEGORY_LABELS] ?? category,
        itemCount: stats.itemCount,
        totalWeightGrams: Number(stats.weightGrams.toFixed(2)),
        percentage:
          totalWeightGrams > 0
            ? Number(((stats.weightGrams / totalWeightGrams) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.totalWeightGrams - a.totalWeightGrams);

    return {
      totalItems,
      totalWeightGrams: Number(totalWeightGrams.toFixed(2)),
      categoryBreakdown,
    };
  }

  /**
   * Computes R = ((B - C) / B) × 100 and A = max(0, B - C) safely handling missing baselines or zero denominators.
   */
  computeReductionAndAvoided(
    baselineWeightGrams: number | null | undefined,
    currentWeightGrams: number,
    reportingPeriod: string,
  ): {
    reductionPercentage: MetricEnvelope<number | null>;
    avoidedPlasticGrams: MetricEnvelope<number | null>;
  } {
    if (baselineWeightGrams === null || baselineWeightGrams === undefined || baselineWeightGrams <= 0) {
      return {
        reductionPercentage: {
          value: null,
          unit: '%',
          reportingPeriod,
          methodology: 'R = ((B - C) / B) * 100; baseline missing or zero',
          dataSource: 'baseline_records & consumption_logs',
          verificationStatus: 'ESTIMATED',
        },
        avoidedPlasticGrams: {
          value: null,
          unit: 'g',
          reportingPeriod,
          methodology: 'A = max(0, B - C) over equivalent period; baseline missing or zero',
          dataSource: 'baseline_records & consumption_logs',
          verificationStatus: 'ESTIMATED',
        },
      };
    }

    const rawReduction = ((baselineWeightGrams - currentWeightGrams) / baselineWeightGrams) * 100;
    const avoided = Math.max(0, baselineWeightGrams - currentWeightGrams);

    return {
      reductionPercentage: {
        value: Number(rawReduction.toFixed(1)),
        unit: '%',
        reportingPeriod,
        methodology: 'R = ((B - C) / B) * 100 using equivalent period baseline',
        dataSource: 'baseline_records & consumption_logs',
        verificationStatus: 'ESTIMATED',
      },
      avoidedPlasticGrams: {
        value: Number(avoided.toFixed(2)),
        unit: 'g',
        reportingPeriod,
        methodology: 'A = max(0, B - C) using equivalent period baseline',
        dataSource: 'baseline_records & consumption_logs',
        verificationStatus: 'ESTIMATED',
      },
    };
  }

  async getUserImpactDashboard(userId: string, days = 30) {
    const now = new Date();
    const periodStart = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const prevWeekStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const [
      user,
      periodLogs,
      currentWeekLogs,
      prevWeekLogs,
      weeklyBaseline,
      activeGoal,
      adoptedAlternativesCount,
      recentReportsCount,
      achievementsCount,
    ] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: {
          userInstitutions: {
            where: { isPrimary: true },
            include: { institution: true, department: true },
          },
        },
      }),
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: periodStart, lte: now } },
        include: { product: true },
        orderBy: { consumedAt: 'asc' },
      }),
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: weekStart, lte: now } },
        include: { product: true },
      }),
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: prevWeekStart, lt: weekStart } },
        include: { product: true },
      }),
      this.prisma.baselineRecord.findFirst({
        where: { userId, periodType: PeriodType.WEEKLY },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.sustainabilityGoal.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.userAlternative.count({
        where: { userId, status: 'ADOPTED' },
      }),
      this.prisma.wasteReport.count({
        where: { reporterId: userId },
      }),
      this.prisma.userAchievement.count({
        where: { userId },
      }),
    ]);

    const periodSummary = this.computePlasticWeightAndCount(periodLogs);
    const currentWeekSummary = this.computePlasticWeightAndCount(currentWeekLogs);
    const prevWeekSummary = this.computePlasticWeightAndCount(prevWeekLogs);

    const effectiveBaselineGrams =
      weeklyBaseline?.baselineWeightGrams ??
      (prevWeekSummary.totalWeightGrams > 0 ? prevWeekSummary.totalWeightGrams : null);

    const { reductionPercentage, avoidedPlasticGrams } = this.computeReductionAndAvoided(
      effectiveBaselineGrams,
      currentWeekSummary.totalWeightGrams,
      'Last 7 days vs baseline',
    );

    // Build daily series for the selected window
    const dailyMap = new Map<string, { itemCount: number; weightGrams: number }>();
    for (let i = Math.min(days, 30) - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { itemCount: 0, weightGrams: 0 });
    }
    for (const log of periodLogs) {
      const key = log.consumedAt.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.itemCount += log.quantity;
        entry.weightGrams = Number((entry.weightGrams + log.quantity * log.unitWeightGrams).toFixed(2));
      }
    }

    const dailyTrends = Array.from(dailyMap.entries()).map(([date, data]) => ({
      date,
      itemCount: data.itemCount,
      weightGrams: data.weightGrams,
    }));

    const points = user?.sustainabilityPoints ?? 0;
    const sustainabilityLevel =
      points >= 1000
        ? 'Eco Champion'
        : points >= 500
          ? 'Zero-Waste Leader'
          : points >= 200
            ? 'Circular Advocate'
            : points >= 50
              ? 'Mindful Tracker'
              : 'Eco Starter';

    const todayKey = now.toISOString().slice(0, 10);
    const loggedToday = periodLogs.some((l) => l.consumedAt.toISOString().slice(0, 10) === todayKey);

    const goalTarget = activeGoal?.targetWeightGrams ?? null;
    const goalProgressPct =
      goalTarget && goalTarget > 0
        ? Number(Math.min(100, Math.max(0, (1 - currentWeekSummary.totalWeightGrams / goalTarget) * 100 + 50)).toFixed(1))
        : null;

    return {
      profile: {
        name: user ? `${user.firstName} ${user.lastName}` : 'User',
        institutionName: user?.userInstitutions[0]?.institution.name ?? null,
        departmentName: user?.userInstitutions[0]?.department?.name ?? null,
        sustainabilityLevel,
        loggedToday,
        currentStreak: user?.currentStreak ?? 0,
        longestStreak: user?.longestStreak ?? 0,
        sustainabilityPoints: points,
        achievementsCount,
      },
      metrics: {
        totalItemsConsumed: {
          value: periodSummary.totalItems,
          unit: 'items',
          reportingPeriod: `Last ${days} days`,
          methodology: 'Sum of logged quantities (Q_i) for non-deleted consumption logs',
          dataSource: 'consumption_logs',
          verificationStatus: 'ESTIMATED',
        } satisfies MetricEnvelope<number>,
        estimatedPlasticWeightGrams: {
          value: periodSummary.totalWeightGrams,
          unit: 'g',
          reportingPeriod: `Last ${days} days`,
          methodology: 'W = Σ(Q_i × M_i) using snapshotted product weights (estimates)',
          dataSource: 'consumption_logs',
          verificationStatus: 'ESTIMATED',
        } satisfies MetricEnvelope<number>,
        weeklyWeightGrams: {
          value: currentWeekSummary.totalWeightGrams,
          unit: 'g',
          reportingPeriod: 'Last 7 days',
          methodology: 'W = Σ(Q_i × M_i) over trailing 7 days',
          dataSource: 'consumption_logs',
          verificationStatus: 'ESTIMATED',
        } satisfies MetricEnvelope<number>,
        previousWeekWeightGrams: prevWeekSummary.totalWeightGrams,
        estimatedPlasticAvoided: avoidedPlasticGrams,
        plasticReductionPercentage: reductionPercentage,
        adoptedAlternativesCount: {
          value: adoptedAlternativesCount,
          unit: 'alternatives',
          reportingPeriod: 'Active',
          methodology: 'Count of user_alternatives with status ADOPTED',
          dataSource: 'user_alternatives',
          verificationStatus: 'REPORTED',
        } satisfies MetricEnvelope<number>,
        wasteReportsSubmitted: recentReportsCount,
      },
      goal: activeGoal
        ? {
            id: activeGoal.id,
            periodType: activeGoal.periodType,
            targetWeightGrams: activeGoal.targetWeightGrams,
            currentWeightGrams: currentWeekSummary.totalWeightGrams,
            withinTarget: currentWeekSummary.totalWeightGrams <= activeGoal.targetWeightGrams,
            progressPct: goalProgressPct,
          }
        : null,
      charts: {
        dailyTrends,
        categoryBreakdown: periodSummary.categoryBreakdown,
      },
      disclaimer:
        'Plastic weights are standardized product estimates unless verified by physical weighing.',
    };
  }

  async getInstitutionImpactAnalytics(institutionId: string, days = 30, departmentId?: string) {
    const now = new Date();
    const periodStart = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

    const [
      institution,
      totalUsers,
      activeLoggers,
      logs,
      departments,
      adoptionsCount,
      reportsByStatus,
      challengesActiveCount,
      verifiedCollections,
      pendingCollectionsCount,
    ] = await Promise.all([
      this.prisma.institution.findUnique({ where: { id: institutionId } }),
      this.prisma.userInstitution.count({ where: { institutionId } }),
      this.prisma.consumptionLog.findMany({
        where: {
          institutionId,
          deletedAt: null,
          consumedAt: { gte: periodStart },
          ...(departmentId ? { departmentId } : {}),
        },
        select: { userId: true },
        distinct: ['userId'],
      }),
      this.prisma.consumptionLog.findMany({
        where: {
          institutionId,
          deletedAt: null,
          consumedAt: { gte: periodStart },
          ...(departmentId ? { departmentId } : {}),
        },
        include: { product: true, department: true },
        orderBy: { consumedAt: 'asc' },
      }),
      this.prisma.department.findMany({
        where: { institutionId },
        include: { _count: { select: { userInstitutions: true } } },
      }),
      this.prisma.userAlternative.count({
        where: {
          status: 'ADOPTED',
          user: { userInstitutions: { some: { institutionId } } },
        },
      }),
      this.prisma.wasteReport.groupBy({
        by: ['status'],
        where: { institutionId },
        _count: { _all: true },
      }),
      this.prisma.challenge.count({
        where: {
          status: 'ACTIVE',
          OR: [{ institutionId: null }, { institutionId }],
        },
      }),
      this.prisma.collectionRecord.aggregate({
        where: {
          verifiedAt: { not: null },
          assignment: { institutionId },
        },
        _sum: { actualWeightKg: true },
        _count: { _all: true },
      }),
      this.prisma.collectionAssignment.count({
        where: { institutionId, status: { in: ['PENDING', 'ACCEPTED', 'SCHEDULED', 'COLLECTED'] } },
      }),
    ]);

    const consumptionSummary = this.computePlasticWeightAndCount(logs);

    // Daily trend
    const dailyMap = new Map<string, { itemCount: number; weightGrams: number }>();
    for (let i = Math.min(days, 30) - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      dailyMap.set(d.toISOString().slice(0, 10), { itemCount: 0, weightGrams: 0 });
    }
    for (const log of logs) {
      const key = log.consumedAt.toISOString().slice(0, 10);
      const entry = dailyMap.get(key);
      if (entry) {
        entry.itemCount += log.quantity;
        entry.weightGrams = Number((entry.weightGrams + log.quantity * log.unitWeightGrams).toFixed(2));
      }
    }

    // Department breakdown
    const deptStatsMap = new Map<string, { id: string; name: string; members: number; itemCount: number; weightGrams: number }>();
    for (const d of departments) {
      deptStatsMap.set(d.id, {
        id: d.id,
        name: d.name,
        members: d._count.userInstitutions,
        itemCount: 0,
        weightGrams: 0,
      });
    }
    for (const log of logs) {
      if (log.departmentId && deptStatsMap.has(log.departmentId)) {
        const s = deptStatsMap.get(log.departmentId)!;
        s.itemCount += log.quantity;
        s.weightGrams = Number((s.weightGrams + log.quantity * log.unitWeightGrams).toFixed(2));
      }
    }

    const totalReports = reportsByStatus.reduce((acc, r) => acc + r._count._all, 0);
    const resolvedReports = reportsByStatus.find((r) => r.status === 'RESOLVED')?._count._all ?? 0;

    // Hotspots (PostGIS clustering fallback-safe coordinate grouping)
    const hotspots = await this.prisma.wasteReport.findMany({
      where: { institutionId },
      select: {
        id: true,
        category: true,
        latitude: true,
        longitude: true,
        addressText: true,
        status: true,
        reportedAt: true,
      },
      orderBy: { reportedAt: 'desc' },
      take: 50,
    });

    return {
      institution,
      kpis: {
        totalRegisteredUsers: totalUsers,
        activeUsersInPeriod: activeLoggers.length,
        estimatedConsumptionItems: {
          value: consumptionSummary.totalItems,
          unit: 'items',
          reportingPeriod: `Last ${days} days`,
          methodology: 'Aggregated consumption log quantities within institution boundary',
          dataSource: 'consumption_logs',
          verificationStatus: 'ESTIMATED',
        } satisfies MetricEnvelope<number>,
        estimatedPlasticWasteGrams: {
          value: consumptionSummary.totalWeightGrams,
          unit: 'g',
          reportingPeriod: `Last ${days} days`,
          methodology: 'W = Σ(Q_i × M_i) across institution members (estimated)',
          dataSource: 'consumption_logs',
          verificationStatus: 'ESTIMATED',
        } satisfies MetricEnvelope<number>,
        verifiedCollectedWasteKg: {
          value: Number((verifiedCollections._sum.actualWeightKg ?? 0).toFixed(2)),
          unit: 'kg',
          reportingPeriod: 'All verified collections',
          methodology: 'Physically weighed & admin-verified collection_records',
          dataSource: 'collection_records',
          verificationStatus: 'VERIFIED',
        } satisfies MetricEnvelope<number>,
        verifiedCollectionsCount: verifiedCollections._count._all,
        pendingCollectionsCount,
        reusableAdoptionsCount: adoptionsCount,
        totalWasteReports: totalReports,
        resolvedWasteReports: resolvedReports,
        activeChallengesCount: challengesActiveCount,
      },
      charts: {
        dailyTrends: Array.from(dailyMap.entries()).map(([date, v]) => ({ date, ...v })),
        categoryBreakdown: consumptionSummary.categoryBreakdown,
        departmentBreakdown: Array.from(deptStatsMap.values()),
        reportStatusBreakdown: reportsByStatus.map((r) => ({
          status: r.status,
          count: r._count._all,
        })),
      },
      hotspots,
    };
  }
}
