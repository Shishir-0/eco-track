import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth, serializeUser } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const updateSchema = z.object({
  firstName: z.string().min(1).max(80).optional(),
  lastName: z.string().min(1).max(80).optional(),
  timezone: z.string().optional(),
  avatarUrl: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await requireAuth(req);
    const user = await prisma.user.findUnique({
      where: { id: authUser.id },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });
    if (!user) throw new HttpError(404, 'User not found');
    return jsonOk(serializeUser(user));
  } catch (err) {
    return handleRouteError(err, '/api/v1/users/me');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await requireAuth(req);
    const body = updateSchema.parse(await req.json());
    const updated = await prisma.user.update({
      where: { id: authUser.id },
      data: {
        ...(body.firstName !== undefined ? { firstName: body.firstName.trim() } : {}),
        ...(body.lastName !== undefined ? { lastName: body.lastName.trim() } : {}),
        ...(body.timezone !== undefined ? { timezone: body.timezone.trim() } : {}),
        ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
      },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });
    return jsonOk(serializeUser(updated));
  } catch (err) {
    return handleRouteError(err, '/api/v1/users/me');
  }
}
