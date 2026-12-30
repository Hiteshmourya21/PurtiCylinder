import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { PushMessage } from '../../common/push/push.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { PushService } from '../../common/push/push.service';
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

type PendingRequests = (user: AuthenticatedUser) => Promise<string[]>;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(NOTIFICATION_REPOSITORY) private readonly notifications: NotificationRepository,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly pushService: PushService,
    private readonly agenciesService: AgenciesService,
  ) {}

  private pendingRequests: PendingRequests = async () => [];

  /**
   * Who knows which requests still wait for a person: ApprovalsService. It
   * depends on Orders and others that depend on this module, so it registers.
   */
  usePendingRequests(source: PendingRequests): void {
    this.pendingRequests = source;
  }

  async create(input: CreateNotificationInput) {
    const doc = await this.notifications.create(input);

    // Fire-and-forget trim — never block the caller's request on this.
    this.trimOldest(input.recipientId).catch(() => undefined);

    // This is the single choke point every notification-triggering call
    // site already funnels through (orders, pickup-requests, ...) — pushing
    // the same thin event here means none of those callers need to know
    // sockets exist. A socket problem must never break notification
    // creation, so this is best-effort and never thrown from `create()`.
    try {
      this.realtimeGateway.emitToUser(input.recipientId, {
        type: doc.type,
        notificationId: doc._id,
        relatedOrder: doc.relatedOrder,
        relatedCustomer: doc.relatedCustomer,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to emit realtime event for notification ${doc._id}: ${(error as Error).message}`,
      );
    }

    // Same choke point, same "never break notification creation" contract —
    // PushService.sendToUser already catches internally, this is covered
    // for every notification type for free (confirmed scope with the user
    // rather than wiring push into just the two originally-named triggers).
    // type and relatedOrder/relatedCustomer travel in the data payload so a tapped
    // notification (background/killed — see App/src/push/registerPush.ts)
    // can resolve to the exact same in-portal route the in-app bell uses
    // (frontend's resolveNotificationLink) — must stay in sync with what
    // NotificationsBellView / resolveNotificationLink expect.
    void this.push(input.agencyId, input.recipientId, {
      title: doc.title,
      body: doc.message,
      data: {
        notificationId: doc._id,
        type: doc.type,
        ...(doc.relatedOrder ? { relatedOrder: doc.relatedOrder } : {}),
        ...(doc.relatedCustomer ? { relatedCustomer: doc.relatedCustomer } : {}),
      },
    });

    return doc;
  }

  /** To the phone, unless the agency's plan has it off. The bell in the app always works. */
  private async push(agencyId: string, userId: string, message: PushMessage): Promise<void> {
    try {
      if (await this.agenciesService.isSwitchedOff(agencyId, 'pushNotifications')) return;
      await this.pushService.sendToUser(userId, message);
    } catch (error) {
      this.logger.warn(`Failed to push to user ${userId}: ${(error as Error).message}`);
    }
  }

  /** Convenience for notifying several people about the same event at once. */
  async createMany(inputs: CreateNotificationInput[]) {
    await Promise.all(inputs.map((input) => this.create(input)));
  }

  private async trimOldest(recipientId: string) {
    const staleIds = await this.notifications.findStaleIds(recipientId, MAX_PER_RECIPIENT);
    await this.notifications.deleteByIds(staleIds);
  }

  /** `exceptPendingFor` leaves out requests that still wait for that person: the bell shows those apart, on top. */
  async listForUser(
    recipientId: string,
    params: { page?: number; limit?: number; unreadOnly?: boolean; exceptPendingFor?: AuthenticatedUser },
  ) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 20, 100);
    const { data, total } = await this.notifications.listForRecipient(recipientId, {
      page,
      limit,
      unreadOnly: params.unreadOnly,
      exceptRefs: params.exceptPendingFor ? await this.pendingRequests(params.exceptPendingFor) : undefined,
    });
    return { data, total, page, limit };
  }

  /** Account deletion: messages carry names. */
  deleteForUser(agencyId: string, userId: string) {
    return this.notifications.deleteForUser(agencyId, userId);
  }

  async getUnreadCount(recipientId: string, exceptPendingFor?: AuthenticatedUser) {
    const exceptRefs = exceptPendingFor ? await this.pendingRequests(exceptPendingFor) : undefined;
    return this.notifications.countUnread(recipientId, exceptRefs);
  }

  markRead(recipientId: string, id: string) {
    return this.notifications.markRead(recipientId, id);
  }

  markAllRead(recipientId: string) {
    return this.notifications.markAllRead(recipientId);
  }
}
