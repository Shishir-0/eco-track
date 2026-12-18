import { NextRequest } from 'next/server';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { hashOpaqueToken } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';
import { enforceRateLimit, getClientIp } from '@/lib/server/rate-limit';

const verifySchema = z.object({ token: z.string().min(10) });

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(`verify-email:${getClientIp(req.headers)}`, 15, 15 * 60 * 1000);
    const { token } = verifySchema.parse(await req.json());
    const user = await prisma.user.findFirst({
      where: { emailVerificationToken: hashOpaqueToken(token.trim()), deletedAt: null },
    });
    if (!user) {
      throw new HttpError(400, 'Invalid or expired verification token');
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { isEmailVerified: true, emailVerificationToken: null },
    });
    await writeAuditLog({
      actorId: user.id,
      action: 'AUTH_VERIFY_EMAIL',
      entityType: 'User',
      entityId: user.id,
    });
    return jsonOk({ message: 'Email verified successfully' });
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/verify-email');
  }
}
