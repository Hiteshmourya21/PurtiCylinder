import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { OrderEvent, OrderEventDocument } from '../schemas/order-event.schema';
import {
  CreateOrderEventData,
  OrderEventFilters,
  OrderEventRecord,
  OrderEventRepository,
} from './order-event.repository';

@Injectable()
export class MongooseOrderEventRepository implements OrderEventRepository {
  constructor(
    @InjectModel(OrderEvent.name) private readonly model: Model<OrderEventDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateOrderEventData, ctx?: TransactionContext): Promise<OrderEventRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ORDER_EVENT, data.agencyId, session);
    const [event] = await this.model.create(
      [
        {
          _id,
          agency: data.agencyId,
          order: data.orderId,
          type: data.type,
          actor: data.actorId ?? null,
          note: data.note,
          metadata: data.metadata ?? {},
        },
      ],
      { session },
    );
    return event.toObject();
  }

  listForOrder(agencyId: string, orderId: string): Promise<OrderEventRecord[]> {
    return this.model
      .find({ agency: agencyId, order: orderId })
      .sort({ createdAt: 1 })
      .populate('actor', 'name role')
      .lean();
  }

  async listForActor(
    agencyId: string,
    actorId: string,
    filters: OrderEventFilters,
  ): Promise<{ data: OrderEventRecord[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const filter: Record<string, unknown> = { agency: agencyId, actor: actorId };
    const range = normalizeDateRange(filters.from, filters.to);
    if (range) filter.createdAt = range;

    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('order', 'status totalAmount')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }
}
