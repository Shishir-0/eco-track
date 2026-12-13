import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const createSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(20),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const list = await prisma.department.findMany({
      where: { institutionId: id },
      include: { _count: { select: { userInstitutions: true } } },
      orderBy: { name: 'asc' },
    });
    return jsonOk(list);
  } catch (err) {
    return handleRouteError(err, '/api/v1/institutions/[id]/departments');
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAuth(req);
    requireRoles(actor, [UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN]);
    const { id } = await context.params;
    if (actor.role === UserRole.INSTITUTION_ADMIN && actor.institutionId !== id) {
      throw new HttpError(403, 'Cannot manage departments of another institution');
    }
    const inst = await prisma.institution.findUnique({ where: { id } });
    if (!inst) throw new HttpError(404, 'Institution not found');

    const body = createSchema.parse(await req.json());
    const created = await prisma.department.create({
      data: {
        institutionId: id,
        name: body.name.trim(),
        code: body.code.trim().toUpperCase(),
      },
    });
    return jsonOk(created, 201);
  } catch (err) {
    return handleRouteError(err, '/api/v1/institutions/[id]/departments');
  }
}
