import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAuth(req);
    const { id } = await context.params;
    const guide = await prisma.segregationGuide.findUnique({ where: { id } });
    if (!guide) throw new HttpError(404, 'Segregation guide not found');
    return jsonOk(guide);
  } catch (err) {
    return handleRouteError(err, '/api/v1/segregation/[id]');
  }
}
