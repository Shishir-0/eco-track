import { NextRequest, NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import {
  hashOpaqueToken,
  issueSessionTokens,
  serializeUser,
  setAuthCookies,
} from '@/lib/server/auth';
import {
  isEmailProviderConfigured,
  isEmailVerificationRequired,
  sendTransactionalEmail,
} from '@/lib/server/email';
import { handleRouteError, HttpError } from '@/lib/server/http';
import { hashPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';

const registerSchema = z.object({
  email: z.string().email(),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, 'Include uppercase, lowercase, and a number'),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  timezone: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    await enforceRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);

    const body = registerSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(body.password);
    const requiresEmailVerification = isEmailVerificationRequired();
    const rawVerificationToken = randomBytes(24).toString('hex');

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: body.firstName.trim(),
        lastName: body.lastName.trim(),
        role: UserRole.USER,
        isEmailVerified: !requiresEmailVerification,
        emailVerificationToken: requiresEmailVerification
          ? hashOpaqueToken(rawVerificationToken)
          : null,
        timezone: body.timezone || 'Asia/Kolkata',
        notificationPreference: { create: {} },
      },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });

    await writeAuditLog({
      actorId: user.id,
      action: 'AUTH_REGISTER',
      entityType: 'User',
      entityId: user.id,
      ipAddress: ip,
    });

    if (requiresEmailVerification) {
      if (isEmailProviderConfigured()) {
        const origin = (process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, '');
        const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(rawVerificationToken)}`;
        const emailResult = await sendTransactionalEmail({
          to: user.email,
          subject: 'Verify your EcoTrack account',
          html: `<p>Welcome to EcoTrack, ${user.firstName}.</p><p>Click <a href="${verifyUrl}">here to verify your email</a> or paste token: <code>${rawVerificationToken}</code></p>`,
        });
        if (!emailResult.sent) {
          throw new HttpError(
            502,
            'Account created, but verification email could not be delivered. Please retry on /verify-email.',
          );
        }
      }

      return NextResponse.json(
        {
          message: 'Registration successful. Please verify your email to continue.',
          requiresEmailVerification: true,
          user: serializeUser(user),
          ...(process.env.NODE_ENV !== 'production'
            ? { devVerificationToken: rawVerificationToken }
            : {}),
        },
        { status: 201 },
      );
    }

    // No external email provider configured: authenticate session immediately so onboarding proceeds smoothly
    const tokens = await issueSessionTokens(user, {
      userAgent: req.headers.get('user-agent'),
      ipAddress: ip,
    });
    const res = NextResponse.json(
      {
        message: 'Registration successful. Redirecting to onboarding setup.',
        requiresEmailVerification: false,
        accessToken: tokens.accessToken,
        user: serializeUser(user),
      },
      { status: 201 },
    );
    setAuthCookies(res, req, tokens.accessToken, tokens.rawRefreshToken, tokens.expiresAt);
    return res;
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/register');
  }
}
