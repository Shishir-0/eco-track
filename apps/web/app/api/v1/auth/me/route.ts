import { NextRequest } from 'next/server';
import { requireAuth, serializeUser } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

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
    if (!user) throw new HttpError(401, 'User not found');
    return jsonOk(serializeUser(user));
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/me');
  }
}
