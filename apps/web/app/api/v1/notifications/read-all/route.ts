import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);

    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });

    return jsonOk({ message: 'All notifications marked as read' });
  } catch (err) {
    return handleRouteError(err, '/api/v1/notifications/read-all');
  }
}
