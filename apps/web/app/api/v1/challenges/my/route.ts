import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const entries = await prisma.userChallenge.findMany({
      where: { userId: user.id },
      include: { challenge: true },
      orderBy: { updatedAt: 'desc' },
    });
    return jsonOk(entries);
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges/my');
  }
}
