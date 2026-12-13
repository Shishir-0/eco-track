import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

@Processor('notifications')
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  async process(job: Job<{ notificationId: string; userId: string }>): Promise<void> {
    this.logger.debug(`Processed notification job ${job.id} for notification ${job.data.notificationId}`);
  }
}
