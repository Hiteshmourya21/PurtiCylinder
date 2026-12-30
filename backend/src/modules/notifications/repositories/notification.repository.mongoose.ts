import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { Notification, NotificationDocument } from '../schemas/notification.schema';
import {
  CreateNotificationData,
  NotificationRecord,
  NotificationRepository,
} from './notification.repository';

@Injectable()
export class MongooseNotificationRepository implements NotificationRepository {
  constructor(
    @InjectModel(Notification.name) private readonly model: Model<NotificationDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateNotificationData): Promise<NotificationRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.NOTIFICATION, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      recipient: data.recipientId,
      type: data.type,
      title: data.title,
      message: data.message,
      relatedOrder: data.relatedOrderId ?? null,
      relatedCustomer: data.relatedCustomerId ?? null,
      requestRef: data.requestRef ?? null,
    });
    return created.toObject();
  }

  countByRecipient(recipientId: string): Promise<number> {
    return this.model.countDocuments({ recipient: recipientId });
  }

  async findStaleIds(recipientId: string, keep: number): Promise<string[]> {
    const count = await this.countByRecipient(recipientId);
    const excess = count - keep;
    if (excess <= 0) return [];
    const stale = await this.model
      .find({ recipient: recipientId })
      .sort({ createdAt: 1 })
      .limit(excess)
      .select('_id')
      .lean();
    return stale.map((d) => d._id);
  }

  async deleteByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.model.deleteMany({ _id: { $in: ids } });
  }

  async deleteForUser(agencyId: string, userId: string): Promise<void> {
    await this.model.deleteMany({
      agency: agencyId,
      $or: [{ recipient: userId }, { relatedCustomer: userId }],
    });
  }

  async listForRecipient(
    recipientId: string,
    params: { page: number; limit: number; unreadOnly?: boolean; exceptRefs?: string[] },
  ): Promise<{ data: NotificationRecord[]; total: number }> {
    const filter: Record<string, unknown> = { recipient: recipientId };
    if (params.unreadOnly) filter.isRead = false;
    if (params.exceptRefs?.length) filter.requestRef = { $nin: params.exceptRefs };

    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((params.page - 1) * params.limit)
        .limit(params.limit)
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  countUnread(recipientId: string, exceptRefs: string[] = []): Promise<number> {
    return this.model.countDocuments({
      recipient: recipientId,
      isRead: false,
      ...(exceptRefs.length > 0 ? { requestRef: { $nin: exceptRefs } } : {}),
    });
  }

  async markRead(recipientId: string, id: string): Promise<void> {
    await this.model.updateOne({ _id: id, recipient: recipientId }, { isRead: true });
  }

  async markAllRead(recipientId: string): Promise<void> {
    await this.model.updateMany({ recipient: recipientId, isRead: false }, { isRead: true });
  }
}
