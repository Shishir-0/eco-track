import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from './prisma';

export async function dispatchNotification(input: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}) {
  const prefs = await prisma.notificationPreference.findUnique({
    where: { userId: input.userId },
  });

  if (prefs) {
    if (input.type === NotificationType.CHALLENGE_REMINDER && !prefs.challengeReminders) return null;
    if (input.type === NotificationType.REPORT_STATUS_UPDATE && !prefs.reportUpdates) return null;
    if (
      (input.type === NotificationType.COLLECTION_ASSIGNED ||
        input.type === NotificationType.COLLECTION_VERIFIED) &&
      !prefs.collectionUpdates
    ) {
      return null;
    }
    if (input.type === NotificationType.ACHIEVEMENT_UNLOCKED && !prefs.achievements) return null;
    if (input.type === NotificationType.ADMIN_ANNOUNCEMENT && !prefs.announcements) return null;
  }

  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  // Optional serverless background dispatch via Upstash QStash when configured
  const qstashToken = process.env.QSTASH_TOKEN;
  const appUrl = process.env.APP_URL;
  if (qstashToken && appUrl) {
    const targetUrl = `${appUrl.replace(/\/$/, '')}/api/v1/notifications`;
    const publishEndpoint = `${(process.env.QSTASH_URL || 'https://qstash.upstash.io/v2/publish').replace(/\/$/, '')}/${encodeURIComponent(targetUrl)}`;
    fetch(publishEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${qstashToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ notificationId: notification.id, userId: input.userId }),
    }).catch(() => {
      // Non-blocking background notification dispatch
    });
  }

  return notification;
}
