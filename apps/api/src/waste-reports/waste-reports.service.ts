import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType, Prisma, UserRole, WasteReportStatus } from '@prisma/client';
import { AuditService } from '../common/audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateWasteReportDto,
  UpdateWasteReportStatusDto,
  WasteReportQueryDto,
} from './dto/waste-reports.dto';

@Injectable()
export class WasteReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  async create(user: RequestUser, dto: CreateWasteReportDto) {
    const reportedAt = dto.reportedAt ? new Date(dto.reportedAt) : new Date();
    if (Number.isNaN(reportedAt.getTime()) || reportedAt.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new BadRequestException('Invalid report timestamp');
    }

    // Duplicate detection using PostGIS ST_DWithin (35 meters radius within last 2 hours, same category)
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const nearbyDuplicates = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM waste_reports
      WHERE category = ${dto.category}::"PlasticCategory"
        AND status NOT IN ('REJECTED', 'CANCELLED', 'RESOLVED')
        AND reported_at >= ${twoHoursAgo}
        AND location_point IS NOT NULL
        AND ST_DWithin(
          location_point,
          ST_SetSRID(ST_MakePoint(${dto.longitude}, ${dto.latitude}), 4326)::geography,
          35
        )
      LIMIT 1
    `;

    if (nearbyDuplicates.length > 0) {
      throw new ConflictException(
        'A similar active waste report already exists within 35 meters of this location.',
      );
    }

    const report = await this.prisma.$transaction(async (tx) => {
      const created = await tx.wasteReport.create({
        data: {
          reporterId: user.id,
          institutionId: user.institutionId,
          category: dto.category,
          description: dto.description.trim(),
          photoUrl: dto.photoUrl ?? null,
          latitude: dto.latitude,
          longitude: dto.longitude,
          addressText: dto.addressText?.trim() || null,
          reportedAt,
          status: WasteReportStatus.SUBMITTED,
        },
      });

      await tx.$executeRaw`
        UPDATE waste_reports
        SET location_point = ST_SetSRID(ST_MakePoint(${dto.longitude}, ${dto.latitude}), 4326)::geography
        WHERE id = ${created.id}
      `;

      await tx.wasteReportUpdate.create({
        data: {
          reportId: created.id,
          actorId: user.id,
          fromStatus: null,
          toStatus: WasteReportStatus.SUBMITTED,
          comment: 'Report submitted by user',
        },
      });

      return created;
    });

    await this.auditService.log({
      actorId: user.id,
      institutionId: user.institutionId,
      action: 'WASTE_REPORT_CREATED',
      entityType: 'WasteReport',
      entityId: report.id,
    });

    return report;
  }

  async findAll(user: RequestUser, query: WasteReportQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.WasteReportWhereInput = {
      ...(user.role === UserRole.USER ? { reporterId: user.id } : {}),
      ...(user.role === UserRole.INSTITUTION_ADMIN
        ? { institutionId: user.institutionId ?? '__none__' }
        : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.search
        ? {
            OR: [
              { description: { contains: query.search, mode: 'insensitive' } },
              { addressText: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.wasteReport.findMany({
        where,
        include: {
          reporter: { select: { id: true, firstName: true, lastName: true, email: true } },
          updates: { orderBy: { createdAt: 'asc' } },
        },
        orderBy: { reportedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.wasteReport.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(user: RequestUser, id: string) {
    const report = await this.prisma.wasteReport.findUnique({
      where: { id },
      include: {
        reporter: { select: { id: true, firstName: true, lastName: true, email: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true } },
        updates: {
          include: { actor: { select: { id: true, firstName: true, lastName: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
        collectionAssignments: true,
      },
    });
    if (!report) {
      throw new NotFoundException('Waste report not found');
    }

    if (user.role === UserRole.USER && report.reporterId !== user.id) {
      throw new ForbiddenException('You can only view your own waste reports');
    }
    if (
      user.role === UserRole.INSTITUTION_ADMIN &&
      report.institutionId !== user.institutionId
    ) {
      throw new ForbiddenException('Cannot access waste reports outside your institution');
    }
    return report;
  }

  async updateStatus(user: RequestUser, id: string, dto: UpdateWasteReportStatusDto) {
    const report = await this.prisma.wasteReport.findUnique({ where: { id } });
    if (!report) {
      throw new NotFoundException('Waste report not found');
    }

    // Standard users may only cancel their own unapproved reports
    if (user.role === UserRole.USER) {
      if (report.reporterId !== user.id) {
        throw new ForbiddenException('Cannot modify another user waste report');
      }
      if (
        dto.status !== WasteReportStatus.CANCELLED ||
        ![WasteReportStatus.SUBMITTED, WasteReportStatus.UNDER_REVIEW].includes(report.status as any)
      ) {
        throw new ForbiddenException('Users may only cancel reports before approval');
      }
    } else if (user.role === UserRole.INSTITUTION_ADMIN) {
      if (report.institutionId !== user.institutionId) {
        throw new ForbiddenException('Cross-institution report modification is forbidden');
      }
      if (report.reporterId === user.id && dto.status === WasteReportStatus.APPROVED) {
        throw new ForbiddenException('Administrators cannot verify their own waste reports');
      }
    } else if (user.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Insufficient permissions to update report status');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.wasteReport.update({
        where: { id },
        data: {
          status: dto.status,
          reviewerId: user.role === UserRole.USER ? report.reviewerId : user.id,
          reviewNotes: dto.reviewNotes?.trim() ?? report.reviewNotes,
          resolutionPhotoUrl: dto.resolutionPhotoUrl ?? report.resolutionPhotoUrl,
          resolvedAt: dto.status === WasteReportStatus.RESOLVED ? new Date() : report.resolvedAt,
        },
      });

      await tx.wasteReportUpdate.create({
        data: {
          reportId: id,
          actorId: user.id,
          fromStatus: report.status,
          toStatus: dto.status,
          comment: dto.reviewNotes?.trim() || `Status updated to ${dto.status}`,
        },
      });

      // Reward points when an admin approves a report (only once upon entering APPROVED)
      if (
        dto.status === WasteReportStatus.APPROVED &&
        report.status !== WasteReportStatus.APPROVED
      ) {
        await tx.user.update({
          where: { id: report.reporterId },
          data: { sustainabilityPoints: { increment: 20 } },
        });
      }

      return next;
    });

    await this.notificationsService.dispatch({
      userId: report.reporterId,
      type: NotificationType.REPORT_STATUS_UPDATE,
      title: 'Waste Report Status Updated',
      message: `Your plastic waste report is now ${dto.status.replace(/_/g, ' ')}.`,
      metadata: { reportId: report.id, status: dto.status },
    });

    await this.auditService.log({
      actorId: user.id,
      institutionId: report.institutionId,
      action: 'WASTE_REPORT_STATUS_UPDATED',
      entityType: 'WasteReport',
      entityId: report.id,
      details: { fromStatus: report.status, toStatus: dto.status },
    });

    return updated;
  }

  async getHotspots(user: RequestUser) {
    const instFilter =
      user.role === UserRole.SUPER_ADMIN
        ? Prisma.empty
        : user.institutionId
          ? Prisma.sql`AND institution_id = ${user.institutionId}`
          : Prisma.sql`AND reporter_id = ${user.id}`;

    const clusters = await this.prisma.$queryRaw<
      Array<{
        grid_lat: number;
        grid_lng: number;
        report_count: bigint;
        active_count: bigint;
      }>
    >`
      SELECT
        ROUND(latitude::numeric, 3)::float AS grid_lat,
        ROUND(longitude::numeric, 3)::float AS grid_lng,
        COUNT(*) AS report_count,
        COUNT(*) FILTER (WHERE status NOT IN ('RESOLVED', 'REJECTED', 'CANCELLED')) AS active_count
      FROM waste_reports
      WHERE 1=1 ${instFilter}
      GROUP BY grid_lat, grid_lng
      ORDER BY report_count DESC
      LIMIT 25
    `;

    return clusters.map((c) => ({
      latitude: c.grid_lat,
      longitude: c.grid_lng,
      reportCount: Number(c.report_count),
      activeCount: Number(c.active_count),
    }));
  }
}
