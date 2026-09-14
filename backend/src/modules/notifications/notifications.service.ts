import { Inject, Injectable } from '@nestjs/common';
import {
  CreateNotificationData,
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from './repositories/notification.repository';

// Cap per recipient so this collection can never grow unbounded — a demo
// or a small agency doesn't need thousands of stale read notifications kept
// forever. Trimmed opportunistically on write, not via a separate cron.
const MAX_PER_RECIPIENT = 200;

export type CreateNotificationInput = CreateNotificationData;

@Injectable()
export class NotificationsService {
  constructor(@Inject(NOTIFICATION_REPOSITORY) private readonly notifications: NotificationRepository) {}

  async create(input: CreateNotificationInput) {
    const doc = await this.notifications.create(input);

    // Fire-and-forget trim — never block the caller's request on this.
    this.trimOldest(input.recipientId).catch(() => undefined);

    return doc;
  }

  /** Convenience for notifying several people about the same event at once. */
  async createMany(inputs: CreateNotificationInput[]) {
    await Promise.all(inputs.map((input) => this.create(input)));
  }

  private async trimOldest(recipientId: string) {
    const staleIds = await this.notifications.findStaleIds(recipientId, MAX_PER_RECIPIENT);
    await this.notifications.deleteByIds(staleIds);
  }

  async listForUser(recipientId: string, params: { page?: number; limit?: number; unreadOnly?: boolean }) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 20, 100);
    const { data, total } = await this.notifications.listForRecipient(recipientId, {
      page,
      limit,
      unreadOnly: params.unreadOnly,
    });
    return { data, total, page, limit };
  }

  getUnreadCount(recipientId: string) {
    return this.notifications.countUnread(recipientId);
  }

  markRead(recipientId: string, id: string) {
    return this.notifications.markRead(recipientId, id);
  }

  markAllRead(recipientId: string) {
    return this.notifications.markAllRead(recipientId);
  }
}
