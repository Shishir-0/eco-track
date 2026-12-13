import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { NotificationType, Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../common/prisma/prisma.service';
import { UpdateNotificationPreferencesDto } from './dto/notifications.dto';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('notifications') private readonly notificationQueue: Queue,
  ) {}

  async dispatch(input: CreateNotificationInput) {
    // Check user preferences before creating notification
    const prefs = await this.prisma.notificationPreference.findUnique({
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

    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });

    // Queue background fanout / reminder job safely
    try {
      await this.notificationQueue.add(
        'deliver',
        { notificationId: notification.id, userId: input.userId },
        { removeOnComplete: true, removeOnFail: true },
      );
    } catch (err) {
      this.logger.warn(`BullMQ enqueue skipped: ${(err as Error).message}`);
    }

    return notification;
  }

  async listForUser(userId: string, unreadOnly = false) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, ...(unreadOnly ? { isRead: false } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { items, unreadCount };
  }

  async markRead(userId: string, id: string) {
    const existing = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { message: 'All notifications marked as read' };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updatePreferences(userId: string, dto: UpdateNotificationPreferencesDto) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: dto,
      create: { userId, ...dto },
    });
  }
}
