import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import {
  issueSessionTokens,
  serializeUser,
  setAuthCookies,
} from '@/lib/server/auth';
import { isEmailVerificationRequired } from '@/lib/server/email';
import { handleRouteError, HttpError } from '@/lib/server/http';
import { verifyPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    await enforceRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);

    const body = loginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();
    await enforceRateLimit(`login:${email}`, 12, 15 * 60 * 1000);

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const valid = await verifyPassword(user.passwordHash, body.password);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password');
    }

    if (isEmailVerificationRequired() && !user.isEmailVerified) {
      throw new HttpError(
        403,
        'Please verify your email address before signing in. Check your inbox or request a new verification email.',
      );
    }

    const tokens = await issueSessionTokens(user, {
      userAgent: req.headers.get('user-agent'),
      ipAddress: ip,
    });

    await writeAuditLog({
      actorId: user.id,
      institutionId: user.userInstitutions[0]?.institutionId,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: ip,
    });

    const res = NextResponse.json({
      accessToken: tokens.accessToken,
      user: serializeUser(user),
    });
    setAuthCookies(res, req, tokens.accessToken, tokens.rawRefreshToken, tokens.expiresAt);
    return res;
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/login');
  }
}
