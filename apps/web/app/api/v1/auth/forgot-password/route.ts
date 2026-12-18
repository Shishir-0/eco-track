import { NextRequest } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { hashOpaqueToken } from '@/lib/server/auth';
import { isEmailProviderConfigured, sendTransactionalEmail } from '@/lib/server/email';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';

const schema = z.object({ email: z.string().email() });

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(`forgot-pw:${getClientIp(req.headers)}`, 5, 15 * 60 * 1000);
    const { email } = schema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!user || !user.isActive || user.deletedAt) {
      return jsonOk({
        message: 'If an account matches this email, password reset instructions have been issued.',
      });
    }

    const rawResetToken = randomBytes(24).toString('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashOpaqueToken(rawResetToken),
        expiresAt: new Date(Date.now() + 3600000),
      },
    });

    if (isEmailProviderConfigured()) {
      const origin = (process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, '');
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawResetToken)}`;
      const emailResult = await sendTransactionalEmail({
        to: user.email,
        subject: 'EcoTrack Password Reset',
        html: `<p>Click <a href="${resetUrl}">here to reset your password</a>. This link expires in 1 hour.</p>`,
      });
      if (!emailResult.sent) {
        throw new HttpError(502, 'Unable to deliver password reset email via configured provider.');
      }
    }

    return jsonOk({
      message: 'If an account matches this email, password reset instructions have been issued.',
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawResetToken } : {}),
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/forgot-password');
  }
}
