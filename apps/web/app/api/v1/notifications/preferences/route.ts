import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const patchSchema = z.object({
  challengeReminders: z.boolean().optional(),
  reportUpdates: z.boolean().optional(),
  collectionUpdates: z.boolean().optional(),
  achievements: z.boolean().optional(),
  announcements: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });
    return jsonOk(prefs);
  } catch (err) {
    return handleRouteError(err, '/api/v1/notifications/preferences');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = patchSchema.parse(await req.json());

    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      update: body,
      create: { userId: user.id, ...body },
    });
    return jsonOk(prefs);
  } catch (err) {
    return handleRouteError(err, '/api/v1/notifications/preferences');
  }
}
