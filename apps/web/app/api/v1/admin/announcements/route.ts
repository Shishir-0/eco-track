import { NextRequest } from 'next/server';
import { NotificationType, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { dispatchNotification } from '@/lib/server/notifications';
import { prisma } from '@/lib/server/prisma';
import { resolveAdminInstitutionScope } from '../../_lib/scope';

const announcementSchema = z.object({
  title: z.string().min(3),
  message: z.string().min(5),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const body = announcementSchema.parse(await req.json());
    const scopedInstId = resolveAdminInstitutionScope(user);

    const members = await prisma.userInstitution.findMany({
      where: scopedInstId ? { institutionId: scopedInstId } : {},
      select: { userId: true },
    });

    await Promise.all(
      members.map((m) =>
        dispatchNotification({
          userId: m.userId,
          type: NotificationType.ADMIN_ANNOUNCEMENT,
          title: body.title.trim(),
          message: body.message.trim(),
        }),
      ),
    );

    return jsonOk({ sentCount: members.length }, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/admin/announcements');
  }
}
