import { NextRequest } from 'next/server';
import { Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';
import { requireAuth, requireRoles } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';
import { resolveAdminInstitutionScope } from '../../_lib/scope';

const roleQuerySchema = z.nativeEnum(UserRole).optional();

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    requireRoles(user, [UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN]);

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(sp.get('limit')) || 20));
    const skip = (page - 1) * limit;
    const search = sp.get('search') || undefined;
    const role = roleQuerySchema.parse(sp.get('role') || undefined);
    const scopedInstId = resolveAdminInstitutionScope(user, sp.get('institutionId'));

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(scopedInstId ? { userInstitutions: { some: { institutionId: scopedInstId } } } : {}),
      ...(role ? { role } : {}),
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          isActive: true,
          isEmailVerified: true,
          sustainabilityPoints: true,
          currentStreak: true,
          createdAt: true,
          userInstitutions: {
            where: { isPrimary: true },
            include: {
              institution: { select: { id: true, name: true } },
              department: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return jsonOk({
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/admin/users');
  }
}
