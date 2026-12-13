import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const q = (req.nextUrl.searchParams.get('q') || '').trim();
    const guides = q
      ? await prisma.segregationGuide.findMany({
          where: {
            OR: [
              { itemName: { contains: q, mode: 'insensitive' } },
              { materialType: { contains: q, mode: 'insensitive' } },
              { disposalInstructions: { contains: q, mode: 'insensitive' } },
            ],
          },
          orderBy: { itemName: 'asc' },
        })
      : await prisma.segregationGuide.findMany({ orderBy: [{ wasteStream: 'asc' }, { itemName: 'asc' }] });
    return jsonOk(guides);
  } catch (err) {
    return handleRouteError(err, '/api/v1/segregation/search');
  }
}
