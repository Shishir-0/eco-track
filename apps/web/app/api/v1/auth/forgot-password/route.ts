import { NextRequest } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { hashOpaqueToken } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const schema = z.object({ email: z.string().email() });

export async function POST(req: NextRequest) {
  try {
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

    return jsonOk({
      message: 'If an account matches this email, password reset instructions have been issued.',
      ...(process.env.NODE_ENV !== 'production' ? { devResetToken: rawResetToken } : {}),
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/forgot-password');
  }
}
