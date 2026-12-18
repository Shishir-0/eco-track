import { NextRequest, NextResponse } from 'next/server';
import { writeAuditLog } from '@/lib/server/audit';
import {
  clearAuthCookies,
  hashOpaqueToken,
  issueSessionTokens,
  REFRESH_COOKIE_NAME,
  serializeUser,
  setAuthCookies,
} from '@/lib/server/auth';
import { handleRouteError, HttpError } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function POST(req: NextRequest) {
  try {
    const rawCookie = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
    if (!rawCookie) {
      throw new HttpError(401, 'Refresh token is missing');
    }

    const tokenHash = hashOpaqueToken(rawCookie);
    const existingToken = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userInstitutions: {
              where: { isPrimary: true },
              include: { institution: true, department: true },
            },
          },
        },
      },
    });

    if (!existingToken) {
      const res = NextResponse.json(
        { statusCode: 401, message: 'Invalid refresh token' },
        { status: 401 },
      );
      clearAuthCookies(res, req);
      return res;
    }

    if (existingToken.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: existingToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await writeAuditLog({
        actorId: existingToken.userId,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        entityType: 'RefreshToken',
        entityId: existingToken.id,
      });
      const res = NextResponse.json(
        { statusCode: 401, message: 'Refresh token reuse detected; all sessions revoked' },
        { status: 401 },
      );
      clearAuthCookies(res, req);
      return res;
    }

    if (
      existingToken.expiresAt < new Date() ||
      !existingToken.user.isActive ||
      existingToken.user.deletedAt
    ) {
      const res = NextResponse.json(
        { statusCode: 401, message: 'Refresh session expired' },
        { status: 401 },
      );
      clearAuthCookies(res, req);
      return res;
    }

    const newTokens = await issueSessionTokens(existingToken.user, {
      userAgent: req.headers.get('user-agent'),
      ipAddress: req.headers.get('x-forwarded-for'),
    });

    await prisma.refreshToken.update({
      where: { id: existingToken.id },
      data: { revokedAt: new Date(), replacedByTokenId: newTokens.refreshTokenId },
    });

    const res = NextResponse.json({
      accessToken: newTokens.accessToken,
      user: serializeUser(existingToken.user),
    });
    setAuthCookies(res, req, newTokens.accessToken, newTokens.rawRefreshToken, newTokens.expiresAt);
    return res;
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/refresh');
  }
}
