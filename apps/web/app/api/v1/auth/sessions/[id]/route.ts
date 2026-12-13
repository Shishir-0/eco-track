import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    await prisma.refreshToken.updateMany({
      where: { id, userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return jsonOk({ message: 'Session revoked' });
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/sessions/[id]');
  }
}
