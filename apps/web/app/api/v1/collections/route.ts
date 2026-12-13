import { NextRequest } from 'next/server';
import {
  CollectionStatus,
  NotificationType,
  PlasticCategory,
  UserRole,
  WasteReportStatus,
} from '@prisma/client';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { dispatchNotification } from '@/lib/server/notifications';
import { prisma } from '@/lib/server/prisma';

const statusQuerySchema = z.nativeEnum(CollectionStatus).optional();

const createSchema = z.object({
  partnerId: z.string().uuid(),
  wasteReportId: z.string().uuid().optional(),
  wasteCategory: z.nativeEnum(PlasticCategory),
  estimatedWeightKg: z.coerce.number().min(0.1),
  locationText: z.string().min(1).max(250),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  scheduledFor: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid scheduledFor date')
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.WASTE_PARTNER, UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const statusParam = req.nextUrl.searchParams.get('status') || undefined;
    const status = statusQuerySchema.parse(statusParam);

    const assignments = await prisma.collectionAssignment.findMany({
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

    return jsonOk(assignments);
  } catch (err) {
    return handleRouteError(err, '/api/v1/collections');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const body = createSchema.parse(await req.json());
    const institutionId = user.institutionId;
    if (!institutionId && user.role !== UserRole.SUPER_ADMIN) {
      throw new HttpError(403, 'Institution context required to assign collection');
    }

    const partner = await prisma.user.findFirst({
      where: { id: body.partnerId, role: UserRole.WASTE_PARTNER, isActive: true },
    });
    if (!partner) {
      throw new HttpError(404, 'Waste management partner not found');
    }

    let resolvedInstitutionId = institutionId;
    if (body.wasteReportId) {
      const report = await prisma.wasteReport.findUnique({ where: { id: body.wasteReportId } });
      if (!report) {
        throw new HttpError(404, 'Linked waste report not found');
      }
      if (user.role === UserRole.INSTITUTION_ADMIN && report.institutionId !== user.institutionId) {
        throw new HttpError(403, 'Cannot assign collection for another institution waste report');
      }
      resolvedInstitutionId = report.institutionId ?? resolvedInstitutionId;
    }

    if (!resolvedInstitutionId) {
      const firstInst = await prisma.institution.findFirst({ where: { isActive: true } });
      if (!firstInst) throw new HttpError(400, 'No active institution found');
      resolvedInstitutionId = firstInst.id;
    }

    const assignment = await prisma.$transaction(async (tx) => {
      const created = await tx.collectionAssignment.create({
        data: {
          institutionId: resolvedInstitutionId!,
          wasteReportId: body.wasteReportId ?? null,
          partnerId: partner.id,
          assignedById: user.id,
          wasteCategory: body.wasteCategory,
          estimatedWeightKg: body.estimatedWeightKg,
          locationText: body.locationText.trim(),
          latitude: body.latitude ?? null,
          longitude: body.longitude ?? null,
          scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
          status: CollectionStatus.PENDING,
        },
        include: {
          partner: { select: { id: true, firstName: true, lastName: true, email: true } },
          institution: { select: { id: true, name: true } },
        },
      });

      if (body.wasteReportId) {
        await tx.wasteReport.update({
          where: { id: body.wasteReportId },
          data: { status: WasteReportStatus.ASSIGNED },
        });
        await tx.wasteReportUpdate.create({
          data: {
            reportId: body.wasteReportId,
            actorId: user.id,
            toStatus: WasteReportStatus.ASSIGNED,
            comment: `Assigned to partner ${partner.firstName} ${partner.lastName}`,
          },
        });
      }

      return created;
    });

    await dispatchNotification({
      userId: partner.id,
      type: NotificationType.COLLECTION_ASSIGNED,
      title: 'New Collection Assignment',
      message: `Assigned pickup at ${body.locationText} (~${body.estimatedWeightKg} kg).`,
      metadata: { assignmentId: assignment.id },
    });

    await writeAuditLog({
      actorId: user.id,
      institutionId: resolvedInstitutionId,
      action: 'COLLECTION_ASSIGNED',
      entityType: 'CollectionAssignment',
      entityId: assignment.id,
    });

    return jsonOk(assignment, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/collections');
  }
}
