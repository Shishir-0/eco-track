import { UserRole } from '@prisma/client';
import { ServerUser } from '@/lib/server/auth';
import { HttpError } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

/** Resolve and enforce institution tenant scope for analytics and admin dashboard queries. */
export async function resolveAnalyticsInstitutionId(
  user: ServerUser,
  requestedInstitutionId?: string | null,
): Promise<string> {
  const requested = requestedInstitutionId || undefined;
  let institutionId =
    user.role === UserRole.SUPER_ADMIN ? (requested ?? user.institutionId) : user.institutionId;

  if (
    user.role === UserRole.INSTITUTION_ADMIN &&
    requested &&
    requested !== user.institutionId
  ) {
    throw new HttpError(403, 'Cross-institution analytics access is denied');
  }

  if (!institutionId && user.role === UserRole.SUPER_ADMIN) {
    const first = await prisma.institution.findFirst({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true },
    });
    institutionId = first?.id ?? null;
  }

  if (!institutionId) {
    throw new HttpError(403, 'No institution scope available for analytics');
  }

  return institutionId;
}

/** Resolve optional institution filter for super-admins or strict tenant isolation for institution admins. */
export function resolveAdminInstitutionScope(
  user: ServerUser,
  requestedInstitutionId?: string | null,
): string | undefined {
  if (user.role === UserRole.SUPER_ADMIN) {
    return requestedInstitutionId || undefined;
  }
  return user.institutionId ?? '__none__';
}

export function parseDaysParam(raw: string | null, defaultDays = 30): number {
  return Math.min(365, Math.max(1, Number(raw) || defaultDays));
}
