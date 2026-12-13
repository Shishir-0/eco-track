import { NextRequest } from 'next/server';
import { PeriodType } from '@prisma/client';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { requireAuth, serializeUser } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const schema = z.object({
  institutionId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  goalPeriod: z.nativeEnum(PeriodType).optional(),
  targetWeightGrams: z.number().min(0).optional(),
  baselineWeeklyGrams: z.number().min(0).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const authUser = await requireAuth(req);
    const body = schema.parse(await req.json());

    const institution = await prisma.institution.findUnique({
      where: { id: body.institutionId, isActive: true },
    });
    if (!institution) throw new HttpError(404, 'Selected institution not found or inactive');

    if (body.departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: body.departmentId, institutionId: body.institutionId },
      });
      if (!dept) throw new HttpError(400, 'Selected department does not belong to this institution');
    }

    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * 86400000);
    const goalEnd = new Date(now.getTime() + 30 * 86400000);

    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.userInstitution.updateMany({
        where: { userId: authUser.id, isPrimary: true },
        data: { isPrimary: false },
      });

      await tx.userInstitution.upsert({
        where: {
          userId_institutionId: { userId: authUser.id, institutionId: body.institutionId },
        },
        update: { departmentId: body.departmentId ?? null, isPrimary: true },
        create: {
          userId: authUser.id,
          institutionId: body.institutionId,
          departmentId: body.departmentId ?? null,
          isPrimary: true,
        },
      });

      if (body.baselineWeeklyGrams !== undefined && body.baselineWeeklyGrams > 0) {
        await tx.baselineRecord.create({
          data: {
            userId: authUser.id,
            institutionId: body.institutionId,
            periodType: PeriodType.WEEKLY,
            baselineWeightGrams: body.baselineWeeklyGrams,
            baselineItemCount: Math.max(1, Math.round(body.baselineWeeklyGrams / 15)),
            periodStart: weekStart,
            periodEnd: now,
            methodology: 'SELF_REPORTED_ONBOARDING_BASELINE',
          },
        });
      }

      if (body.targetWeightGrams !== undefined) {
        await tx.sustainabilityGoal.updateMany({
          where: { userId: authUser.id, isActive: true },
          data: { isActive: false },
        });
        await tx.sustainabilityGoal.create({
          data: {
            userId: authUser.id,
            institutionId: body.institutionId,
            periodType: body.goalPeriod ?? PeriodType.WEEKLY,
            targetWeightGrams: body.targetWeightGrams,
            startsAt: now,
            endsAt: goalEnd,
            isActive: true,
          },
        });
      }

      return tx.user.update({
        where: { id: authUser.id },
        data: { onboardingCompleted: true },
        include: {
          userInstitutions: {
            where: { isPrimary: true },
            include: { institution: true, department: true },
          },
        },
      });
    });

    await writeAuditLog({
      actorId: authUser.id,
      institutionId: body.institutionId,
      action: 'USER_ONBOARDING_COMPLETED',
      entityType: 'User',
      entityId: authUser.id,
    });

    return jsonOk(serializeUser(updatedUser));
  } catch (err) {
    return handleRouteError(err, '/api/v1/users/me/onboarding');
  }
}
