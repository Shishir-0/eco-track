import { NextRequest } from 'next/server';
import { NotificationType, UserRole, WasteReportStatus } from '@prisma/client';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { dispatchNotification } from '@/lib/server/notifications';
import { prisma } from '@/lib/server/prisma';

const patchSchema = z.object({
  status: z.nativeEnum(WasteReportStatus),
  reviewNotes: z.string().max(500).optional(),
  resolutionPhotoUrl: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const report = await prisma.wasteReport.findUnique({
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
    if (!report) throw new HttpError(404, 'Waste report not found');
    if (user.role === UserRole.USER && report.reporterId !== user.id) {
      throw new HttpError(403, 'You can only view your own waste reports');
    }
    if (user.role === UserRole.INSTITUTION_ADMIN && report.institutionId !== user.institutionId) {
      throw new HttpError(403, 'Cannot access waste reports outside your institution');
    }
    return jsonOk(report);
  } catch (err) {
    return handleRouteError(err, '/api/v1/waste-reports/[id]');
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());

    const report = await prisma.wasteReport.findUnique({ where: { id } });
    if (!report) throw new HttpError(404, 'Waste report not found');

    if (user.role === UserRole.USER) {
      if (report.reporterId !== user.id) {
        throw new HttpError(403, 'Cannot modify another user waste report');
      }
      if (
        body.status !== WasteReportStatus.CANCELLED ||
        ![WasteReportStatus.SUBMITTED, WasteReportStatus.UNDER_REVIEW].includes(report.status as any)
      ) {
        throw new HttpError(403, 'Users may only cancel reports before approval');
      }
    } else if (user.role === UserRole.INSTITUTION_ADMIN) {
      if (report.institutionId !== user.institutionId) {
        throw new HttpError(403, 'Cross-institution report modification is forbidden');
      }
      if (report.reporterId === user.id && body.status === WasteReportStatus.APPROVED) {
        throw new HttpError(403, 'Administrators cannot verify their own waste reports');
      }
    } else if (user.role !== UserRole.SUPER_ADMIN) {
      throw new HttpError(403, 'Insufficient permissions to update report status');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.wasteReport.update({
        where: { id },
        data: {
          status: body.status,
          reviewerId: user.role === UserRole.USER ? report.reviewerId : user.id,
          reviewNotes: body.reviewNotes?.trim() ?? report.reviewNotes,
          resolutionPhotoUrl: body.resolutionPhotoUrl ?? report.resolutionPhotoUrl,
          resolvedAt: body.status === WasteReportStatus.RESOLVED ? new Date() : report.resolvedAt,
        },
      });
      await tx.wasteReportUpdate.create({
        data: {
          reportId: id,
          actorId: user.id,
          fromStatus: report.status,
          toStatus: body.status,
          comment: body.reviewNotes?.trim() || `Status updated to ${body.status}`,
        },
      });
      if (body.status === WasteReportStatus.APPROVED && report.status !== WasteReportStatus.APPROVED) {
        await tx.user.update({
          where: { id: report.reporterId },
          data: { sustainabilityPoints: { increment: 20 } },
        });
      }
      return next;
    });

    await dispatchNotification({
      userId: report.reporterId,
      type: NotificationType.REPORT_STATUS_UPDATE,
      title: 'Waste Report Status Updated',
      message: `Your plastic waste report is now ${body.status.replace(/_/g, ' ')}.`,
      metadata: { reportId: report.id, status: body.status },
    });

    await writeAuditLog({
      actorId: user.id,
      institutionId: report.institutionId,
      action: 'WASTE_REPORT_STATUS_UPDATED',
      entityType: 'WasteReport',
      entityId: report.id,
      details: { fromStatus: report.status, toStatus: body.status },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/waste-reports/[id]');
  }
}
