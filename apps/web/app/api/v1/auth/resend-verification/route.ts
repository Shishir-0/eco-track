import { NextRequest } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { hashOpaqueToken } from '@/lib/server/auth';
import { isEmailProviderConfigured, sendTransactionalEmail } from '@/lib/server/email';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';

const schema = z.object({ email: z.string().email() });

export async function POST(req: NextRequest) {
  try {
    enforceRateLimit(`resend-verify:${getClientIp(req.headers)}`, 5, 15 * 60 * 1000);
    const { email } = schema.parse(await req.json());
    const normalized = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user || user.isEmailVerified || !user.isActive || user.deletedAt) {
      return jsonOk({
        message: 'If an unverified account exists for this email, a verification link has been sent.',
      });
    }

    const rawToken = randomBytes(24).toString('hex');
    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerificationToken: hashOpaqueToken(rawToken) },
    });

    if (isEmailProviderConfigured()) {
      const origin = (process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, '');
      const verifyUrl = `${origin}/verify-email?token=${encodeURIComponent(rawToken)}`;
      await sendTransactionalEmail({
        to: user.email,
        subject: 'Verify your EcoTrack account',
        html: `<p>Click <a href="${verifyUrl}">here to verify your EcoTrack email</a>.</p>`,
      });
    }

    return jsonOk({
      message: 'If an unverified account exists for this email, a verification link has been sent.',
      ...(process.env.NODE_ENV !== 'production' ? { devVerificationToken: rawToken } : {}),
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/resend-verification');
  }
}
