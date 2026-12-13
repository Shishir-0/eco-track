import { NextRequest } from 'next/server';
import { WasteStream } from '@prisma/client';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const wasteStream = req.nextUrl.searchParams.get('wasteStream') as WasteStream | null;
    const jurisdiction = req.nextUrl.searchParams.get('jurisdiction');

    const guides = await prisma.segregationGuide.findMany({
      where: {
        ...(wasteStream ? { wasteStream } : {}),
        ...(jurisdiction ? { jurisdiction } : {}),
      },
      orderBy: [{ wasteStream: 'asc' }, { itemName: 'asc' }],
    });
    return jsonOk(guides);
  } catch (err) {
    return handleRouteError(err, '/api/v1/segregation');
  }
}
