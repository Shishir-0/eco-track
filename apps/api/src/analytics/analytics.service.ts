import { ForbiddenException, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { ImpactEngineService } from './impact-engine.service';

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly impactEngine: ImpactEngineService,
  ) {}

  getUserAnalytics(userId: string, days = 30) {
    return this.impactEngine.getUserImpactDashboard(userId, days);
  }

  async getInstitutionAnalytics(actor: RequestUser, requestedInstitutionId?: string, days = 30, departmentId?: string) {
    const institutionId =
      actor.role === UserRole.SUPER_ADMIN
        ? requestedInstitutionId ?? actor.institutionId
        : actor.institutionId;

    if (!institutionId) {
      throw new ForbiddenException('No institution scope available for analytics');
    }
    if (
      actor.role === UserRole.INSTITUTION_ADMIN &&
      requestedInstitutionId &&
      requestedInstitutionId !== actor.institutionId
    ) {
      throw new ForbiddenException('Cross-institution analytics access is denied');
    }

    return this.impactEngine.getInstitutionImpactAnalytics(institutionId, days, departmentId);
  }

  async getPublicImpactStats() {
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
      this.prisma.institution.count({ where: { isActive: true } }),
      this.prisma.consumptionLog.aggregate({
        where: { deletedAt: null },
        _sum: { quantity: true, totalWeightGrams: true },
      }),
      this.prisma.consumptionLog.count({ where: { deletedAt: null, isDemoData: true } }),
      this.prisma.consumptionLog.count({ where: { deletedAt: null, isDemoData: false } }),
      this.prisma.collectionRecord.aggregate({
        where: { verifiedAt: { not: null } },
        _sum: { actualWeightKg: true },
        _count: { _all: true },
      }),
      this.prisma.collectionAssignment.count({ where: { isDemoData: true } }),
      this.prisma.collectionAssignment.count({ where: { isDemoData: false } }),
      this.prisma.userAlternative.count({ where: { status: 'ADOPTED' } }),
      this.prisma.wasteReport.count(),
    ]);

    const containsSeedData = demoLogs > 0 || demoCollections > 0;

    return {
      dataClassification:
        realLogs === 0 && realCollections === 0 && containsSeedData
          ? 'SAMPLE_SEED_DATA'
          : containsSeedData
            ? 'COMBINED_REAL_AND_DEMO_SEED'
            : 'LIVE_PRODUCTION_DATA',
      institutionsActive: institutionsCount,
      estimatedPlasticItemsTracked: totalLogs._sum.quantity ?? 0,
      estimatedPlasticWeightKg: Number((((totalLogs._sum.totalWeightGrams ?? 0)) / 1000).toFixed(2)),
      verifiedCollectedWasteKg: Number((verifiedCollections._sum.actualWeightKg ?? 0).toFixed(2)),
      verifiedCollectionsCount: verifiedCollections._count._all,
      reusableAlternativesAdopted: totalAdoptions,
      wasteReportsSubmitted: totalReports,
      disclosure:
        containsSeedData
          ? 'Includes clearly tagged demonstration seed records alongside live database entries.'
          : 'Derived strictly from verified live database records.',
    };
  }

  async generateInstitutionCsv(actor: RequestUser, requestedInstitutionId?: string, days = 30) {
    const data = await this.getInstitutionAnalytics(actor, requestedInstitutionId, days);
    const lines: string[] = [
      'Section,Metric,Value,Unit,Status,Methodology',
      `Institution,Name,"${data.institution?.name ?? 'Unknown'}",text,VERIFIED,Institution record`,
      `KPI,Registered Users,${data.kpis.totalRegisteredUsers},users,VERIFIED,Database count`,
      `KPI,Active Users (${days}d),${data.kpis.activeUsersInPeriod},users,VERIFIED,Distinct loggers in window`,
      `KPI,Estimated Plastic Items,${data.kpis.estimatedConsumptionItems.value},items,ESTIMATED,"${data.kpis.estimatedConsumptionItems.methodology}"`,
      `KPI,Estimated Plastic Weight,${data.kpis.estimatedPlasticWasteGrams.value},g,ESTIMATED,"${data.kpis.estimatedPlasticWasteGrams.methodology}"`,
      `KPI,Verified Collected Waste,${data.kpis.verifiedCollectedWasteKg.value},kg,VERIFIED,"${data.kpis.verifiedCollectedWasteKg.methodology}"`,
      `KPI,Reusable Adoptions,${data.kpis.reusableAdoptionsCount},adoptions,REPORTED,User alternative records`,
      `KPI,Total Waste Reports,${data.kpis.totalWasteReports},reports,REPORTED,Waste report count`,
      `KPI,Resolved Waste Reports,${data.kpis.resolvedWasteReports},reports,VERIFIED,Resolved report count`,
      '',
      'Category Breakdown,Category,Item Count,Estimated Weight (g),Share (%)',
      ...data.charts.categoryBreakdown.map(
        (c) => `Category,"${c.label}",${c.itemCount},${c.totalWeightGrams},${c.percentage}`,
      ),
      '',
      'Department Breakdown,Department,Members,Item Count,Estimated Weight (g)',
      ...data.charts.departmentBreakdown.map(
        (d) => `Department,"${d.name}",${d.members},${d.itemCount},${d.weightGrams}`,
      ),
    ];
    return lines.join('\n');
  }

  async generateInstitutionPdf(actor: RequestUser, requestedInstitutionId?: string, days = 30): Promise<Buffer> {
    const data = await this.getInstitutionAnalytics(actor, requestedInstitutionId, days);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(20).fillColor('#065F46').text('EcoTrack Institutional Sustainability Report');
      doc.moveDown(0.4);
      doc
        .fontSize(11)
        .fillColor('#3F4D46')
        .text(`Institution: ${data.institution?.name ?? 'Institution'} (${data.institution?.city ?? ''})`);
      doc.text(`Reporting Window: Last ${days} days | Generated: ${new Date().toISOString()}`);
      doc.moveDown(1);

      doc.fontSize(14).fillColor('#111815').text('1. Executive Summary');
      doc.moveDown(0.4);
      doc.fontSize(10).fillColor('#3F4D46');
      doc.text(`• Total Registered Users: ${data.kpis.totalRegisteredUsers}`);
      doc.text(`• Active Participants (${days}d): ${data.kpis.activeUsersInPeriod}`);
      doc.text(
        `• Estimated Plastic Consumption: ${data.kpis.estimatedConsumptionItems.value} items (${(
          data.kpis.estimatedPlasticWasteGrams.value / 1000
        ).toFixed(2)} kg) [ESTIMATED]`,
      );
      doc.text(
        `• Physically Verified Collected Waste: ${data.kpis.verifiedCollectedWasteKg.value} kg across ${data.kpis.verifiedCollectionsCount} verified pickups [VERIFIED]`,
      );
      doc.text(`• Reusable Alternatives Adopted: ${data.kpis.reusableAdoptionsCount}`);
      doc.text(
        `• Waste Reports: ${data.kpis.resolvedWasteReports} resolved out of ${data.kpis.totalWasteReports} submitted`,
      );
      doc.moveDown(1);

      doc.fontSize(14).fillColor('#111815').text('2. Plastic Category Breakdown (Estimated)');
      doc.moveDown(0.4);
      doc.fontSize(10).fillColor('#3F4D46');
      if (data.charts.categoryBreakdown.length === 0) {
        doc.text('No consumption records logged during this period.');
      } else {
        for (const cat of data.charts.categoryBreakdown) {
          doc.text(`• ${cat.label}: ${cat.itemCount} items — ${cat.totalWeightGrams} g (${cat.percentage}%)`);
        }
      }
      doc.moveDown(1);

      doc.fontSize(14).fillColor('#111815').text('3. Department Performance');
      doc.moveDown(0.4);
      doc.fontSize(10).fillColor('#3F4D46');
      for (const dept of data.charts.departmentBreakdown) {
        doc.text(
          `• ${dept.name} (${dept.members} members): ${dept.itemCount} items — ${dept.weightGrams} g`,
        );
      }

      doc.moveDown(1.5);
      doc
        .fontSize(8.5)
        .fillColor('#64746B')
        .text(
          'Methodology Note: Consumption weights are computed as W = Σ(Qi × Mi) using snapshotted catalogue estimates. Collection weights reflect physically weighed and administrator-verified partner records.',
        );

      doc.end();
    });
  }
}
