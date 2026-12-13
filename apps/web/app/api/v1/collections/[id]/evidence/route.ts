import { NextRequest } from 'next/server';
import { CollectionStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const evidenceSchema = z.object({
  actualWeightKg: z.coerce.number().min(0.1),
  destinationFacility: z.string().min(1).max(200),
  disposalMethod: z.string().min(1).max(150),
  evidencePhotoUrl: z.string().optional(),
  notes: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.WASTE_PARTNER, UserRole.SUPER_ADMIN]);

    const { id } = await context.params;
    const body = evidenceSchema.parse(await req.json());

    const assignment = await prisma.collectionAssignment.findUnique({ where: { id } });
    if (!assignment) {
      throw new HttpError(404, 'Collection assignment not found');
    }
    if (user.role === UserRole.WASTE_PARTNER && assignment.partnerId !== user.id) {
      throw new HttpError(403, 'Cannot submit evidence for another partner assignment');
    }

    const record = await prisma.$transaction(async (tx) => {
      const upserted = await tx.collectionRecord.upsert({
        where: { assignmentId: id },
        update: {
          actualWeightKg: body.actualWeightKg,
          destinationFacility: body.destinationFacility.trim(),
          disposalMethod: body.disposalMethod.trim(),
          evidencePhotoUrl: body.evidencePhotoUrl ?? null,
          notes: body.notes?.trim() || null,
          collectedAt: new Date(),
        },
        create: {
          assignmentId: id,
          partnerId: assignment.partnerId,
          actualWeightKg: body.actualWeightKg,
          destinationFacility: body.destinationFacility.trim(),
          disposalMethod: body.disposalMethod.trim(),
          evidencePhotoUrl: body.evidencePhotoUrl ?? null,
          notes: body.notes?.trim() || null,
        },
      });

      await tx.collectionAssignment.update({
        where: { id },
        data: { status: CollectionStatus.COLLECTED },
      });

      return upserted;
    });

    return jsonOk(record, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/collections/[id]/evidence');
  }
}
