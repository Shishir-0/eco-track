import { NextRequest } from 'next/server';
import { UserRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import { hashOpaqueToken, serializeUser } from '@/lib/server/auth';
import { handleRouteError, HttpError, jsonOk } from '@/lib/server/http';
import { hashPassword } from '@/lib/server/password';
import { prisma } from '@/lib/server/prisma';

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
    const body = registerSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(body.password);
    const rawVerificationToken = randomBytes(24).toString('hex');

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: body.firstName.trim(),
        lastName: body.lastName.trim(),
        role: UserRole.USER,
        isEmailVerified: false,
        emailVerificationToken: hashOpaqueToken(rawVerificationToken),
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
    });

    return jsonOk(
      {
        message: 'Registration successful. Please verify your email to continue.',
        user: serializeUser(user),
        ...(process.env.NODE_ENV !== 'production'
          ? { devVerificationToken: rawVerificationToken }
          : {}),
      },
      201,
    );
  } catch (err) {
    return handleRouteError(err, '/api/v1/auth/register');
  }
}
