import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const instId = user.institutionId;

    const [individualUsers, departments, institutions] = await Promise.all([
      prisma.user.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          ...(instId ? { userInstitutions: { some: { institutionId: instId } } } : {}),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          sustainabilityPoints: true,
          currentStreak: true,
          userInstitutions: {
            where: { isPrimary: true },
            include: { department: true },
          },
        },
        orderBy: { sustainabilityPoints: 'desc' },
        take: 15,
      }),
      instId
        ? prisma.department.findMany({
            where: { institutionId: instId },
            include: {
              userInstitutions: {
                include: {
                  user: { select: { sustainabilityPoints: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      prisma.institution.findMany({
        where: { isActive: true },
        include: {
          userInstitutions: {
            include: {
              user: { select: { sustainabilityPoints: true } },
            },
          },
        },
      }),
    ]);

    const departmentLeaderboard = departments
      .map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        memberCount: d.userInstitutions.length,
        totalPoints: d.userInstitutions.reduce(
          (sum, ui) => sum + ui.user.sustainabilityPoints,
          0,
        ),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);

    const institutionLeaderboard = institutions
      .map((inst) => ({
        id: inst.id,
        name: inst.name,
        city: inst.city,
        memberCount: inst.userInstitutions.length,
        totalPoints: inst.userInstitutions.reduce(
          (sum, ui) => sum + ui.user.sustainabilityPoints,
          0,
        ),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);

    return jsonOk({
      individuals: individualUsers.map((u, idx) => ({
        rank: idx + 1,
        id: u.id,
        name: `${u.firstName} ${u.lastName}`,
        department: u.userInstitutions[0]?.department?.name ?? null,
        points: u.sustainabilityPoints,
        streak: u.currentStreak,
      })),
      departments: departmentLeaderboard.map((d, idx) => ({ rank: idx + 1, ...d })),
      institutions: institutionLeaderboard.map((i, idx) => ({ rank: idx + 1, ...i })),
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/challenges/leaderboard');
  }
}
