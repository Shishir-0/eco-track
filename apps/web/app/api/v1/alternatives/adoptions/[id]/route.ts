import { NextRequest } from 'next/server';
import { AdoptionStatus } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const schema = z.object({
  status: z.nativeEnum(AdoptionStatus),
  notes: z.string().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAuth(req);
    const { id } = await context.params;
    const record = await prisma.userAlternative.findUnique({ where: { id } });
    if (!record) throw new HttpError(404, 'Adoption record not found');
    if (record.userId !== user.id) {
      throw new HttpError(403, 'Cannot modify another user adoption record');
    }

    const body = schema.parse(await req.json());
    const updated = await prisma.userAlternative.update({
      where: { id },
      data: {
        status: body.status,
        adoptedAt: body.status === AdoptionStatus.ADOPTED ? record.adoptedAt ?? new Date() : null,
        notes: body.notes !== undefined ? body.notes.trim() || null : record.notes,
      },
      include: { alternative: true },
    });
    return jsonOk(updated);
  } catch (err) {
    return handleRouteError(err, '/api/v1/alternatives/adoptions/[id]');
  }
}
