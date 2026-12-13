import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;

    const existing = await prisma.notification.findFirst({ where: { id, userId: user.id } });
    if (!existing) {
      throw new HttpError(404, 'Notification not found');
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });

    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/notifications/[id]/read');
  }
}
