import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import {
  issueSessionTokens,
  REFRESH_COOKIE_NAME,
  refreshCookieOptions,
  serializeUser,
} from '@/lib/server/auth';
import { handleRouteError, HttpError } from '@/lib/server/http';
import { verifyPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = loginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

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

    const tokens = await issueSessionTokens(user, {
      userAgent: req.headers.get('user-agent'),
      ipAddress: req.headers.get('x-forwarded-for'),
    });

    await writeAuditLog({
      actorId: user.id,
      institutionId: user.userInstitutions[0]?.institutionId,
      action: 'AUTH_LOGIN',
      entityType: 'User',
      entityId: user.id,
    });

    const res = NextResponse.json({
      accessToken: tokens.accessToken,
      user: serializeUser(user),
    });
    res.cookies.set(
      REFRESH_COOKIE_NAME,
      tokens.rawRefreshToken,
      refreshCookieOptions(tokens.expiresAt),
    );
    return res;
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/login');
  }
}
