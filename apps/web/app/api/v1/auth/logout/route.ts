import { NextRequest, NextResponse } from 'next/server';
import { hashOpaqueToken, optionalAuth, REFRESH_COOKIE_NAME } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { prisma } from '@/lib/server/prisma';

export async function POST(req: NextRequest) {
  const rawCookie = req.cookies.get(REFRESH_COOKIE_NAME)?.value;
  if (rawCookie) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashOpaqueToken(rawCookie), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  const user = await optionalAuth(req);
  if (user) {
    await writeAuditLog({
      actorId: user.id,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: user.id,
    });
  }
  const res = NextResponse.json({ message: 'Logged out successfully' });
  res.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    path: '/api/v1/auth',
    maxAge: 0,
  });
  return res;
}
