import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CollectionStatus, NotificationType, UserRole, WasteReportStatus } from '@prisma/client';
import { AuditService } from '../common/audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateCollectionAssignmentDto,
  SubmitCollectionEvidenceDto,
  UpdateCollectionStatusDto,
} from './dto/collections.dto';

@Injectable()
export class CollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  async list(user: RequestUser, status?: CollectionStatus) {
    return this.prisma.collectionAssignment.findMany({
      where: {
        ...(user.role === UserRole.WASTE_PARTNER ? { partnerId: user.id } : {}),
        ...(user.role === UserRole.INSTITUTION_ADMIN
          ? { institutionId: user.institutionId ?? '__none__' }
          : {}),
        ...(status ? { status } : {}),
      },
      include: {
        institution: { select: { id: true, name: true, city: true } },
        partner: { select: { id: true, firstName: true, lastName: true, email: true } },
        wasteReport: { select: { id: true, category: true, description: true, photoUrl: true } },
        collectionRecord: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listPartners() {
    return this.prisma.user.findMany({
      where: { role: UserRole.WASTE_PARTNER, isActive: true, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, email: true },
      orderBy: { firstName: 'asc' },
    });
  }

  async createAssignment(actor: RequestUser, dto: CreateCollectionAssignmentDto) {
    const institutionId = actor.institutionId;
    if (!institutionId && actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Institution context required to assign collection');
    }

    const partner = await this.prisma.user.findFirst({
      where: { id: dto.partnerId, role: UserRole.WASTE_PARTNER, isActive: true },
    });
    if (!partner) {
      throw new NotFoundException('Waste management partner not found');
    }

    let resolvedInstitutionId = institutionId;
    if (dto.wasteReportId) {
      const report = await this.prisma.wasteReport.findUnique({ where: { id: dto.wasteReportId } });
      if (!report) {
        throw new NotFoundException('Linked waste report not found');
      }
      if (actor.role === UserRole.INSTITUTION_ADMIN && report.institutionId !== actor.institutionId) {
        throw new ForbiddenException('Cannot assign collection for another institution waste report');
      }
      resolvedInstitutionId = report.institutionId ?? resolvedInstitutionId;
    }

    if (!resolvedInstitutionId) {
      const firstInst = await this.prisma.institution.findFirst({ where: { isActive: true } });
      if (!firstInst) throw new BadRequestException('No active institution found');
      resolvedInstitutionId = firstInst.id;
    }

    const assignment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.collectionAssignment.create({
        data: {
          institutionId: resolvedInstitutionId!,
          wasteReportId: dto.wasteReportId ?? null,
          partnerId: partner.id,
          assignedById: actor.id,
          wasteCategory: dto.wasteCategory,
          estimatedWeightKg: dto.estimatedWeightKg,
          locationText: dto.locationText.trim(),
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
          scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
          status: CollectionStatus.PENDING,
        },
        include: {
          partner: { select: { id: true, firstName: true, lastName: true, email: true } },
          institution: { select: { id: true, name: true } },
        },
      });

      if (dto.wasteReportId) {
        await tx.wasteReport.update({
          where: { id: dto.wasteReportId },
          data: { status: WasteReportStatus.ASSIGNED },
        });
        await tx.wasteReportUpdate.create({
          data: {
            reportId: dto.wasteReportId,
            actorId: actor.id,
            toStatus: WasteReportStatus.ASSIGNED,
            comment: `Assigned to partner ${partner.firstName} ${partner.lastName}`,
          },
        });
      }

      return created;
    });

    await this.notificationsService.dispatch({
      userId: partner.id,
      type: NotificationType.COLLECTION_ASSIGNED,
      title: 'New Collection Assignment',
      message: `Assigned pickup at ${dto.locationText} (~${dto.estimatedWeightKg} kg).`,
      metadata: { assignmentId: assignment.id },
    });

    await this.auditService.log({
      actorId: actor.id,
      institutionId: resolvedInstitutionId,
      action: 'COLLECTION_ASSIGNED',
      entityType: 'CollectionAssignment',
      entityId: assignment.id,
    });

    return assignment;
  }

  async updateStatus(actor: RequestUser, id: string, dto: UpdateCollectionStatusDto) {
    const assignment = await this.prisma.collectionAssignment.findUnique({
      where: { id },
      include: { collectionRecord: true },
    });
    if (!assignment) {
      throw new NotFoundException('Collection assignment not found');
    }

    if (actor.role === UserRole.WASTE_PARTNER) {
      if (assignment.partnerId !== actor.id) {
        throw new ForbiddenException('You can only update your own collection assignments');
      }
      if (dto.status === CollectionStatus.VERIFIED) {
        throw new ForbiddenException('Only administrators can verify completed collections');
      }
    } else if (actor.role === UserRole.INSTITUTION_ADMIN) {
      if (assignment.institutionId !== actor.institutionId) {
        throw new ForbiddenException('Cross-institution collection access denied');
      }
    } else if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Insufficient permissions');
    }

    if (dto.status === CollectionStatus.VERIFIED && !assignment.collectionRecord) {
      throw new BadRequestException('Cannot verify a collection before partner evidence is submitted');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.collectionAssignment.update({
        where: { id },
        data: {
          status: dto.status,
          scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : assignment.scheduledFor,
          rejectionReason:
            dto.status === CollectionStatus.REJECTED ? dto.reasonOrNotes ?? null : assignment.rejectionReason,
        },
        include: { collectionRecord: true, partner: true },
      });

      if (dto.status === CollectionStatus.VERIFIED && assignment.collectionRecord) {
        await tx.collectionRecord.update({
          where: { id: assignment.collectionRecord.id },
          data: {
            verifiedById: actor.id,
            verifiedAt: new Date(),
            verificationNotes: dto.reasonOrNotes ?? 'Verified by administrator',
          },
        });

        if (assignment.wasteReportId) {
          await tx.wasteReport.update({
            where: { id: assignment.wasteReportId },
            data: { status: WasteReportStatus.RESOLVED, resolvedAt: new Date() },
          });
          await tx.wasteReportUpdate.create({
            data: {
              reportId: assignment.wasteReportId,
              actorId: actor.id,
              toStatus: WasteReportStatus.RESOLVED,
              comment: 'Collection completed and verified by administrator',
            },
          });
        }
      } else if (dto.status === CollectionStatus.SCHEDULED && assignment.wasteReportId) {
        await tx.wasteReport.update({
          where: { id: assignment.wasteReportId },
          data: { status: WasteReportStatus.IN_PROGRESS },
        });
      }

      return next;
    });

    if (dto.status === CollectionStatus.VERIFIED) {
      await this.notificationsService.dispatch({
        userId: assignment.partnerId,
        type: NotificationType.COLLECTION_VERIFIED,
        title: 'Collection Verified',
        message: `Your collection at ${assignment.locationText} has been verified.`,
        metadata: { assignmentId: assignment.id },
      });
    }

    await this.auditService.log({
      actorId: actor.id,
      institutionId: assignment.institutionId,
      action: 'COLLECTION_STATUS_UPDATED',
      entityType: 'CollectionAssignment',
      entityId: assignment.id,
      details: { status: dto.status },
    });

    return updated;
  }

  async submitEvidence(actor: RequestUser, id: string, dto: SubmitCollectionEvidenceDto) {
    const assignment = await this.prisma.collectionAssignment.findUnique({ where: { id } });
    if (!assignment) {
      throw new NotFoundException('Collection assignment not found');
    }
    if (actor.role === UserRole.WASTE_PARTNER && assignment.partnerId !== actor.id) {
      throw new ForbiddenException('Cannot submit evidence for another partner assignment');
    }

    return this.prisma.$transaction(async (tx) => {
      const record = await tx.collectionRecord.upsert({
        where: { assignmentId: id },
        update: {
          actualWeightKg: dto.actualWeightKg,
          destinationFacility: dto.destinationFacility.trim(),
          disposalMethod: dto.disposalMethod.trim(),
          evidencePhotoUrl: dto.evidencePhotoUrl ?? null,
          notes: dto.notes?.trim() || null,
          collectedAt: new Date(),
        },
        create: {
          assignmentId: id,
          partnerId: assignment.partnerId,
          actualWeightKg: dto.actualWeightKg,
          destinationFacility: dto.destinationFacility.trim(),
          disposalMethod: dto.disposalMethod.trim(),
          evidencePhotoUrl: dto.evidencePhotoUrl ?? null,
          notes: dto.notes?.trim() || null,
        },
      });

      await tx.collectionAssignment.update({
        where: { id },
        data: { status: CollectionStatus.COLLECTED },
      });

      return record;
    });
  }
}
