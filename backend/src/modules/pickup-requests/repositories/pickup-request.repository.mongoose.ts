import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { PickupRequest, PickupRequestDocument, PickupRequestStatus } from '../schemas/pickup-request.schema';
import {
  CreatePickupRequestData,
  PickupRequestFilters,
  PickupRequestRecord,
  PickupRequestRepository,
  ResolvePickupRequestData,
} from './pickup-request.repository';

@Injectable()
export class MongoosePickupRequestRepository implements PickupRequestRepository {
  constructor(
    @InjectModel(PickupRequest.name) private readonly model: Model<PickupRequestDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreatePickupRequestData, ctx?: TransactionContext): Promise<PickupRequestRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.PICKUP_REQUEST, data.agencyId, session);
    const [created] = await this.model.create(
      [
        {
          _id,
          agency: data.agencyId,
          agent: data.agentId,
          customer: data.customerId,
          cylinderTypes: data.cylinderTypes,
          snapshotQuantities: data.snapshotQuantities,
          requestedQuantities: data.requestedQuantities,
          noPhone: data.noPhone,
        },
      ],
      { session },
    );
    return created.toObject();
  }

  findById(id: string): Promise<PickupRequestRecord | null> {
    return this.model.findById(id).lean();
  }

  private buildFilter(base: Record<string, unknown>, filters: PickupRequestFilters) {
    const filter = { ...base };
    if (filters.status) filter.status = filters.status;
    return filter;
  }

  async listForAgent(
    agencyId: string,
    agentId: string,
    filters: PickupRequestFilters,
  ): Promise<{ data: PickupRequestRecord[]; total: number }> {
    const filter = this.buildFilter({ agency: agencyId, agent: agentId }, filters);
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('customer', 'name phone address')
        .populate('answeredBy', 'name')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  async listForCustomer(
    agencyId: string,
    customerId: string,
    filters: PickupRequestFilters,
  ): Promise<{ data: PickupRequestRecord[]; total: number }> {
    const filter = this.buildFilter({ agency: agencyId, customer: customerId }, filters);
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('agent', 'name phone')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  listForOffice(agencyId: string, limit: number): Promise<PickupRequestRecord[]> {
    return this.model
      .find({ agency: agencyId, status: PickupRequestStatus.PENDING, noPhone: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('agent', 'name')
      .populate('customer', 'name')
      .lean();
  }

  resolve(
    id: string,
    data: ResolvePickupRequestData,
    ctx?: TransactionContext,
  ): Promise<PickupRequestRecord | null> {
    return this.model
      .findOneAndUpdate(
        { _id: id, status: PickupRequestStatus.PENDING },
        {
          $set: {
            status: data.status,
            respondedAt: data.respondedAt,
            answeredBy: data.answeredBy,
            ...(data.collectedQuantities ? { collectedQuantities: data.collectedQuantities } : {}),
          },
        },
        { new: true, session: unwrapSession(ctx) },
      )
      .lean();
  }
}
