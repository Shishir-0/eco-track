import { NextRequest, NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { SignJWT, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'crypto';
import { prisma } from './prisma';
import { HttpError } from './http';

export const ACCESS_COOKIE_NAME = 'ecotrack_access';
export const REFRESH_COOKIE_NAME = 'ecotrack_refresh';

export interface ServerUser {
  id: string;
  email: string;
  role: UserRole;
  institutionId: string | null;
  departmentId: string | null;
}

export function getAuthSecretBytes(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.JWT_ACCESS_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'ecotrack_dev_auth_secret_change_in_prod' : '');
  if (!secret || secret.startsWith('replace_with_')) {
    throw new HttpError(500, 'Server authentication secret is not configured');
  }
  return new TextEncoder().encode(secret);
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function signAccessToken(payload: { sub: string; email: string; role: UserRole }) {
  return new SignJWT({ email: payload.email, role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_ACCESS_EXPIRES_IN || '15m')
    .sign(getAuthSecretBytes());
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, getAuthSecretBytes());
  return payload;
}

export function serializeUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  onboardingCompleted: boolean;
  sustainabilityPoints: number;
  currentStreak: number;
  longestStreak: number;
  timezone: string;
  userInstitutions?: Array<{
    institutionId: string;
    departmentId: string | null;
    institution: { name: string };
    department: { name: string } | null;
  }>;
}) {
  const primary = user.userInstitutions?.[0];
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    onboardingCompleted: user.onboardingCompleted,
    sustainabilityPoints: user.sustainabilityPoints,
    currentStreak: user.currentStreak,
    longestStreak: user.longestStreak,
    timezone: user.timezone,
    institutionId: primary?.institutionId ?? null,
    institutionName: primary?.institution.name ?? null,
    departmentId: primary?.departmentId ?? null,
    departmentName: primary?.department?.name ?? null,
  };
}

export async function issueSessionTokens(
  user: { id: string; email: string; role: UserRole },
  meta?: { userAgent?: string | null; ipAddress?: string | null },
) {
  const accessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const rawRefreshToken = randomBytes(48).toString('hex');
  const refreshDays = Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7);
  const expiresAt = new Date(Date.now() + refreshDays * 86400000);

  const record = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashOpaqueToken(rawRefreshToken),
      userAgent: meta?.userAgent ?? null,
      ipAddress: meta?.ipAddress ?? null,
      expiresAt,
    },
  });

  return { accessToken, rawRefreshToken, refreshTokenId: record.id, expiresAt };
}

export async function requireAuth(req: NextRequest): Promise<ServerUser> {
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const cookieToken = req.cookies.get(ACCESS_COOKIE_NAME)?.value?.trim() || null;
  const token = bearerToken || cookieToken;

  if (!token) {
    throw new HttpError(401, 'Authentication token required');
  }

  let sub: string | undefined;
  try {
    const payload = await verifyAccessToken(token);
    sub = payload.sub;
  } catch {
    throw new HttpError(401, 'Invalid or expired access token');
  }
  if (!sub) {
    throw new HttpError(401, 'Invalid access token subject');
  }

  const user = await prisma.user.findUnique({
    where: { id: sub },
    include: {
      userInstitutions: {
        where: { isPrimary: true },
        take: 1,
      },
    },
  });
  if (!user || !user.isActive || user.deletedAt) {
    throw new HttpError(401, 'User account is inactive or unavailable');
  }
  const membership = user.userInstitutions[0];
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    institutionId: membership?.institutionId ?? null,
    departmentId: membership?.departmentId ?? null,
  };
}

export async function optionalAuth(req: NextRequest): Promise<ServerUser | null> {
  try {
    return await requireAuth(req);
  } catch {
    return null;
  }
}

export function requireRoles(user: ServerUser, roles: UserRole[]) {
  if (!roles.includes(user.role)) {
    throw new HttpError(403, 'Insufficient permissions for this action');
  }
}

export function shouldUseSecureCookies(req?: NextRequest): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (req) {
    const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
    const proto = forwardedProto || req.nextUrl.protocol.replace(':', '').toLowerCase();
    return proto === 'https';
  }
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export function setAuthCookies(
  res: NextResponse,
  req: NextRequest,
  accessToken: string,
  rawRefreshToken: string,
  refreshExpiresAt: Date,
) {
  const secure = shouldUseSecureCookies(req);
  res.cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });
  res.cookies.set(REFRESH_COOKIE_NAME, rawRefreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
    expires: refreshExpiresAt,
  });
}

export function clearAuthCookies(res: NextResponse, req: NextRequest) {
  const secure = shouldUseSecureCookies(req);
  res.cookies.set(ACCESS_COOKIE_NAME, '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  res.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 0,
  });
}

export function refreshCookieOptions(expiresAt: Date, req?: NextRequest) {
  return {
    httpOnly: true,
    secure: shouldUseSecureCookies(req),
    sameSite: 'lax' as const,
    path: '/api/v1/auth',
    expires: expiresAt,
  };
}
