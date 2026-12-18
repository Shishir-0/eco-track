import { NextRequest } from 'next/server';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { hashOpaqueToken } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { hashPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';

const schema = z.object({
  token: z.string().min(10),
  newPassword: z
    .string()
    .min(8)
    .max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/),
});

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(`reset-pw:${getClientIp(req.headers)}`, 10, 15 * 60 * 1000);
    const body = schema.parse(await req.json());
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashOpaqueToken(body.token.trim()) },
    });
    if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
      throw new HttpError(400, 'Invalid or expired password reset token');
    }

    const passwordHash = await hashPassword(body.newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: resetRecord.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await writeAuditLog({
      actorId: resetRecord.userId,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'User',
      entityId: resetRecord.userId,
    });

    return jsonOk({ message: 'Password updated successfully. Please sign in again.' });
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/reset-password');
  }
}
