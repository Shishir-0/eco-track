import { NextRequest } from 'next/server';
import { CollectionStatus, NotificationType, UserRole, WasteReportStatus } from '@prisma/client';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { dispatchNotification } from '@/lib/server/notifications';
import { prisma } from '@/lib/server/prisma';

const patchSchema = z.object({
  status: z.nativeEnum(CollectionStatus),
  scheduledFor: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid scheduledFor date')
    .optional(),
  reasonOrNotes: z.string().max(400).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.WASTE_PARTNER, UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());

    const assignment = await prisma.collectionAssignment.findUnique({
      where: { id },
      include: { collectionRecord: true },
    });
    if (!assignment) {
      throw new HttpError(404, 'Collection assignment not found');
    }

    if (user.role === UserRole.WASTE_PARTNER) {
      if (assignment.partnerId !== user.id) {
        throw new HttpError(403, 'You can only update your own collection assignments');
      }
      if (body.status === CollectionStatus.VERIFIED) {
        throw new HttpError(403, 'Only administrators can verify completed collections');
      }
    } else if (user.role === UserRole.INSTITUTION_ADMIN) {
      if (assignment.institutionId !== user.institutionId) {
        throw new HttpError(403, 'Cross-institution collection access denied');
      }
    }

    if (body.status === CollectionStatus.VERIFIED && !assignment.collectionRecord) {
      throw new HttpError(400, 'Cannot verify a collection before partner evidence is submitted');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.collectionAssignment.update({
        where: { id },
        data: {
          status: body.status,
          scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : assignment.scheduledFor,
          rejectionReason:
            body.status === CollectionStatus.REJECTED
              ? body.reasonOrNotes ?? null
              : assignment.rejectionReason,
        },
        include: { collectionRecord: true, partner: true },
      });

      if (body.status === CollectionStatus.VERIFIED && assignment.collectionRecord) {
        await tx.collectionRecord.update({
          where: { id: assignment.collectionRecord.id },
          data: {
            verifiedById: user.id,
            verifiedAt: new Date(),
            verificationNotes: body.reasonOrNotes ?? 'Verified by administrator',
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
              actorId: user.id,
              toStatus: WasteReportStatus.RESOLVED,
              comment: 'Collection completed and verified by administrator',
            },
          });
        }
      } else if (body.status === CollectionStatus.SCHEDULED && assignment.wasteReportId) {
        await tx.wasteReport.update({
          where: { id: assignment.wasteReportId },
          data: { status: WasteReportStatus.IN_PROGRESS },
        });
      }

      return next;
    });

    if (body.status === CollectionStatus.VERIFIED) {
      await dispatchNotification({
        userId: assignment.partnerId,
        type: NotificationType.COLLECTION_VERIFIED,
        title: 'Collection Verified',
        message: `Your collection at ${assignment.locationText} has been verified.`,
        metadata: { assignmentId: assignment.id },
      });
    }

    await writeAuditLog({
      actorId: user.id,
      institutionId: assignment.institutionId,
      action: 'COLLECTION_STATUS_UPDATED',
      entityType: 'CollectionAssignment',
      entityId: assignment.id,
      details: { status: body.status },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/collections/[id]/status');
  }
}
