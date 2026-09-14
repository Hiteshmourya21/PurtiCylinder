import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { Notification, NotificationDocument, NotificationType } from './schemas/notification.schema';

// Cap per recipient so this collection can never grow unbounded — a demo
// or a small agency doesn't need thousands of stale read notifications kept
// forever. Trimmed opportunistically on write, not via a separate cron.
const MAX_PER_RECIPIENT = 200;

export interface CreateNotificationInput {
  agencyId: string;
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedOrderId?: string | null;
  relatedCustomerId?: string | null;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly model: Model<NotificationDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(input: CreateNotificationInput) {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.NOTIFICATION, input.agencyId);
    const doc = await this.model.create({
      _id,
      agency: input.agencyId,
      recipient: input.recipientId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedOrder: input.relatedOrderId ?? null,
      relatedCustomer: input.relatedCustomerId ?? null,
    });

    // Fire-and-forget trim — never block the caller's request on this.
    this.trimOldest(input.recipientId).catch(() => undefined);

    return doc;
  }

  /** Convenience for notifying several people about the same event at once. */
  async createMany(inputs: CreateNotificationInput[]) {
    await Promise.all(inputs.map((input) => this.create(input)));
  }

  private async trimOldest(recipientId: string) {
    const count = await this.model.countDocuments({ recipient: recipientId });
    if (count <= MAX_PER_RECIPIENT) return;
    const excess = count - MAX_PER_RECIPIENT;
    const stale = await this.model
      .find({ recipient: recipientId })
      .sort({ createdAt: 1 })
      .limit(excess)
      .select('_id')
      .lean();
    await this.model.deleteMany({ _id: { $in: stale.map((d) => d._id) } });
  }

  async listForUser(recipientId: string, params: { page?: number; limit?: number; unreadOnly?: boolean }) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 20, 100);
    const filter: Record<string, unknown> = { recipient: recipientId };
    if (params.unreadOnly) filter.isRead = false;

    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  getUnreadCount(recipientId: string) {
    return this.model.countDocuments({ recipient: recipientId, isRead: false });
  }

  async markRead(recipientId: string, id: string) {
    await this.model.updateOne({ _id: id, recipient: recipientId }, { isRead: true });
  }

  async markAllRead(recipientId: string) {
    await this.model.updateMany({ recipient: recipientId, isRead: false }, { isRead: true });
  }
}
