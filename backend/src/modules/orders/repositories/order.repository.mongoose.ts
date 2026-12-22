import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { OrderStatus, PaymentMethod } from '../../../common/enums/order-status.enum';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { escapeRegex } from '../../../common/utils/regex.util';
import { Order, OrderDocument, PaymentHistoryEntry } from '../schemas/order.schema';
import { PiiCipher, looksLikePhone } from '../../../common/crypto/pii-cipher';
import { decryptUserPii } from '../../users/schemas/user-pii.plugin';
import {
  CreateOrderData,
  ListOptions,
  OrderRecord,
  OrderRepository,
  OrderWithRelations,
  PaymentsFilter,
  RatingSummary,
} from './order.repository';

const LATEST_RATINGS = 10;

@Injectable()
export class MongooseOrderRepository implements OrderRepository {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    private readonly idGenerator: IdGeneratorService,
    private readonly cipher: PiiCipher,
  ) {}

  async create(data: CreateOrderData): Promise<OrderRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ORDER, data.agencyId);
    const created = await this.orderModel.create({
      _id,
      agency: data.agencyId,
      consumer: data.consumerId,
      sourceWarehouse: data.sourceWarehouseId,
      area: data.area ?? null,
      quantity: data.quantity,
      originQuantity: data.originQuantity,
      unitPrices: data.unitPrices,
      totalAmount: data.totalAmount,
      amountRemaining: data.amountRemaining,
      status: data.status,
      paymentStatus: data.paymentStatus,
      deliveryOtp: data.deliveryOtp,
      requestedSlot: data.requestedSlot ?? null,
    });
    return created.toObject();
  }

  async list(
    filter: Record<string, unknown>,
    opts: ListOptions,
  ): Promise<{ data: OrderWithRelations[]; total: number }> {
    const [data, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((opts.page - 1) * opts.limit)
        .limit(opts.limit)
        .populate('consumer', 'name phone address location')
        .populate('deliveryAgent', 'name phone')
        .lean() as unknown as Promise<OrderWithRelations[]>,
      this.orderModel.countDocuments(filter),
    ]);
    return { data, total };
  }

  async searchWithLookup(
    filter: Record<string, unknown>,
    searchTerm: string,
    opts: ListOptions,
  ): Promise<{ data: OrderWithRelations[]; total: number }> {
    const re = new RegExp(escapeRegex(searchTerm), 'i');
    // "1042" or "#001042", the number people see and read out.
    const orderNumber = /^#?0*(\d{1,9})$/.exec(searchTerm)?.[1];
    const pipeline: any[] = [
      { $match: filter },
      {
        $lookup: {
          from: 'users',
          localField: 'consumer',
          foreignField: '_id',
          // A bare $lookup pulls the *entire* foreign document — including
          // passwordHash, since `select: false` is a Mongoose query-builder
          // feature that raw aggregation pipelines never see. Project down
          // to the same fields the non-search path's .populate() exposes.
          pipeline: [{ $project: { name: 1, phone: 1, phoneHash: 1 } }],
          as: 'consumer',
        },
      },
      { $unwind: '$consumer' },
      {
        $lookup: {
          from: 'users',
          localField: 'deliveryAgent',
          foreignField: '_id',
          pipeline: [{ $project: { name: 1, phone: 1, phoneHash: 1 } }],
          as: 'deliveryAgent',
        },
      },
      { $unwind: { path: '$deliveryAgent', preserveNullAndEmptyArrays: true } },
      {
        $match: {
          // consumer.phone is encrypted (user-pii.plugin.ts): only a full
          // phone number matches, via its blind index.
          $or: [
            { 'consumer.name': re },
            ...(looksLikePhone(searchTerm)
              ? [{ 'consumer.phoneHash': this.cipher.blindIndex('phone', searchTerm) }]
              : []),
            { _id: searchTerm },
            ...(orderNumber ? [{ _id: new RegExp(`-o-0*${orderNumber}$`) }] : []),
          ],
        },
      },
      { $sort: { createdAt: -1 } },
    ];
    const [data, countResult] = await Promise.all([
      this.orderModel.aggregate([
        ...pipeline,
        { $skip: (opts.page - 1) * opts.limit },
        { $limit: opts.limit },
      ]),
      this.orderModel.aggregate([...pipeline, { $count: 'total' }]),
    ]);
    // A raw $lookup bypasses the User schema plugin: decrypt explicitly.
    for (const row of data) {
      decryptUserPii(row.consumer, this.cipher);
      decryptUserPii(row.deliveryAgent, this.cipher);
    }
    return { data, total: countResult[0]?.total ?? 0 };
  }

  findById(id: string, ctx?: TransactionContext): Promise<OrderRecord | null> {
    return this.orderModel
      .findById(id)
      .session(unwrapSession(ctx) ?? null)
      .lean();
  }

  findByIdWithFullRelations(id: string): Promise<OrderWithRelations | null> {
    return this.orderModel
      .findById(id)
      // The inventories tell the agent how many empties can be collected.
      .populate('consumer', 'name phone address location emptyInventory filledInventory')
      .populate('deliveryAgent', 'name phone currentLocation')
      .populate('sourceWarehouse', 'name address')
      .lean() as unknown as Promise<OrderWithRelations | null>;
  }

  async existsActiveForAgent(agencyId: string, agentId: string, excludeOrderId: string): Promise<boolean> {
    const found = await this.orderModel.exists({
      agency: agencyId,
      deliveryAgent: agentId,
      _id: { $ne: excludeOrderId },
      status: { $in: [OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY] },
      // The agent has nothing left to do on these — they wait for an admin.
      restNotNeeded: { $ne: true },
    });
    return !!found;
  }

  async listLoadedQuantities(
    agencyId: string,
    agentId: string,
    ctx?: TransactionContext,
  ): Promise<Record<string, number>[]> {
    const rows = await this.orderModel
      .find({
        agency: agencyId,
        deliveryAgent: agentId,
        status: { $in: [OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, OrderStatus.PARTIAL_DELIVERY] },
        restNotNeeded: { $ne: true },
      })
      .select('quantity')
      .session(unwrapSession(ctx) ?? null)
      .lean();
    return rows.map((row) => row.quantity);
  }

  update(id: string, patch: Partial<OrderRecord>, ctx?: TransactionContext): Promise<OrderRecord | null> {
    return this.orderModel
      .findByIdAndUpdate(id, { $set: patch }, { new: true, session: unwrapSession(ctx) })
      .lean();
  }

  async summarizeRatings(
    agencyId: string,
    agentId: string,
    ratedAt?: { $gte?: Date; $lte?: Date },
  ): Promise<RatingSummary> {
    const filter = {
      agency: agencyId,
      deliveryAgent: agentId,
      'rating.stars': { $gte: 1 },
      ...(ratedAt ? { 'rating.ratedAt': ratedAt } : {}),
    };
    const [[totals], latest] = await Promise.all([
      this.orderModel.aggregate<{ average: number; count: number }>([
        { $match: filter },
        { $group: { _id: null, average: { $avg: '$rating.stars' }, count: { $sum: 1 } } },
      ]),
      this.orderModel
        .find(filter)
        .sort({ 'rating.ratedAt': -1 })
        .limit(LATEST_RATINGS)
        .select('rating consumer')
        .populate<{ consumer: { name: string } | null }>('consumer', 'name')
        .lean(),
    ]);
    return {
      average: totals?.average ?? null,
      count: totals?.count ?? 0,
      latest: latest.map(({ _id, consumer, rating }) => ({
        order: _id,
        customerName: consumer?.name ?? '',
        stars: rating!.stars,
        note: rating!.note,
        ratedAt: rating!.ratedAt,
      })),
    };
  }

  async listPaymentsAggregate(
    agencyId: string,
    filters: PaymentsFilter,
  ): Promise<{ data: Record<string, unknown>[]; total: number }> {
    const match: Record<string, unknown> = { agency: agencyId };
    if (filters.customerId) match.consumer = filters.customerId;

    const verified = filters.verified ?? 'verified';
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);

    const pipeline: any[] = [{ $match: match }, { $unwind: '$paymentHistory' }];

    const paymentMatch: Record<string, unknown> = {};
    if (filters.method) paymentMatch['paymentHistory.method'] = filters.method;
    const range = normalizeDateRange(filters.from, filters.to);
    if (range) paymentMatch['paymentHistory.collectedAt'] = range;
    if (verified === 'verified') paymentMatch.adminVerifiedAt = { $ne: null };
    else if (verified === 'unverified') paymentMatch.adminVerifiedAt = null;
    if (Object.keys(paymentMatch).length > 0) pipeline.push({ $match: paymentMatch });

    pipeline.push({ $sort: { 'paymentHistory.collectedAt': -1 } });

    pipeline.push({
      $facet: {
        data: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $lookup: { from: 'users', localField: 'consumer', foreignField: '_id', as: 'consumer' } },
          { $unwind: '$consumer' },
          {
            $lookup: { from: 'users', localField: 'deliveryAgent', foreignField: '_id', as: 'deliveryAgent' },
          },
          { $unwind: { path: '$deliveryAgent', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: { $concat: [{ $toString: '$_id' }, '-', { $toString: '$paymentHistory.collectedAt' }] },
              order: '$_id',
              orderStatus: '$status',
              verified: { $ne: ['$adminVerifiedAt', null] },
              consumer: { _id: '$consumer._id', name: '$consumer.name', phone: '$consumer.phone' },
              deliveryAgent: { _id: '$deliveryAgent._id', name: '$deliveryAgent.name' },
              amount: '$paymentHistory.amount',
              method: '$paymentHistory.method',
              receiptNumber: '$paymentHistory.receiptNumber',
              collectedAt: '$paymentHistory.collectedAt',
            },
          },
        ],
        totalCount: [{ $count: 'count' }],
      },
    });

    const [result] = await this.orderModel.aggregate(pipeline);
    const data = result?.data ?? [];
    // Raw $lookup bypasses the User schema plugin: decrypt the projected phone.
    for (const row of data) decryptUserPii(row.consumer, this.cipher);
    return { data, total: result?.totalCount?.[0]?.count ?? 0 };
  }

  async addPayment(id: string, payment: PaymentHistoryEntry, ctx?: TransactionContext): Promise<void> {
    await this.orderModel.updateOne(
      { _id: id },
      { $push: { paymentHistory: payment } },
      { session: unwrapSession(ctx) },
    );
  }

  async listUncountedCash(
    agencyId: string,
    agentId?: string,
    ctx?: TransactionContext,
  ): Promise<{ agentId: string; amount: number }[]> {
    const rows = await this.orderModel
      .aggregate([
        {
          $match: {
            agency: agencyId,
            paymentHistory: { $elemMatch: { method: PaymentMethod.CASH, handover: null } },
            ...(agentId && { $or: [{ deliveryAgent: agentId }, { 'paymentHistory.collectedBy': agentId }] }),
          },
        },
        { $unwind: '$paymentHistory' },
        {
          $match: {
            'paymentHistory.method': PaymentMethod.CASH,
            'paymentHistory.handover': null,
            // Payments from before day close have no collector. Verifying the
            // order was then the only sign that the cash had arrived.
            $or: [{ 'paymentHistory.collectedBy': { $exists: true } }, { adminVerifiedAt: null }],
          },
        },
        {
          $group: {
            _id: { $ifNull: ['$paymentHistory.collectedBy', '$deliveryAgent'] },
            amount: { $sum: '$paymentHistory.amount' },
          },
        },
        ...(agentId ? [{ $match: { _id: agentId } }] : []),
      ])
      .session(unwrapSession(ctx) ?? null);
    return rows.filter((row) => row._id).map((row) => ({ agentId: row._id, amount: row.amount }));
  }

  // Must cover exactly the payments listUncountedCash adds up.
  async markCashCounted(
    agencyId: string,
    agentId: string,
    handoverId: string,
    ctx?: TransactionContext,
  ): Promise<void> {
    const set = { $set: { 'paymentHistory.$[payment].handover': handoverId } };
    const uncounted = { method: PaymentMethod.CASH, handover: null };
    const filter = { 'payment.method': PaymentMethod.CASH, 'payment.handover': null };
    const session = unwrapSession(ctx);

    await this.orderModel.updateMany(
      { agency: agencyId, paymentHistory: { $elemMatch: { ...uncounted, collectedBy: agentId } } },
      set,
      { session, arrayFilters: [{ ...filter, 'payment.collectedBy': agentId }] },
    );
    await this.orderModel.updateMany(
      {
        agency: agencyId,
        deliveryAgent: agentId,
        adminVerifiedAt: null,
        paymentHistory: { $elemMatch: { ...uncounted, collectedBy: { $exists: false } } },
      },
      set,
      { session, arrayFilters: [{ ...filter, 'payment.collectedBy': { $exists: false } }] },
    );
  }

  async sumCollectedByMethod(
    agencyId: string,
    from: Date,
    to: Date,
  ): Promise<{ agentId: string | null; method: PaymentMethod; amount: number }[]> {
    const inRange = { $gte: from, $lt: to };
    const rows = await this.orderModel.aggregate([
      { $match: { agency: agencyId, paymentHistory: { $elemMatch: { collectedAt: inRange } } } },
      { $unwind: '$paymentHistory' },
      { $match: { 'paymentHistory.collectedAt': inRange } },
      {
        $group: {
          _id: {
            agent: { $ifNull: ['$paymentHistory.collectedBy', '$deliveryAgent'] },
            method: '$paymentHistory.method',
          },
          amount: { $sum: '$paymentHistory.amount' },
        },
      },
    ]);
    return rows.map((row) => ({
      agentId: row._id.agent ?? null,
      method: row._id.method,
      amount: row.amount,
    }));
  }

  findAvailableForAgent(agencyId: string, agentId: string, limit: number): Promise<OrderWithRelations[]> {
    return this.orderModel
      .find({
        agency: agencyId,
        status: { $in: [OrderStatus.PENDING, OrderStatus.ASSIGNED] },
        $or: [{ deliveryAgent: null }, { deliveryAgent: agentId }],
      })
      .populate('consumer', 'name phone address location')
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean() as unknown as Promise<OrderWithRelations[]>;
  }

  listActiveForAgents(agencyId: string, agentIds: string[]): Promise<OrderWithRelations[]> {
    return this.orderModel
      .find({
        agency: agencyId,
        deliveryAgent: { $in: agentIds },
        status: {
          $in: [
            OrderStatus.ASSIGNED,
            OrderStatus.PICKED_UP,
            OrderStatus.IN_TRANSIT,
            OrderStatus.PARTIAL_DELIVERY,
          ],
        },
      })
      .populate('consumer', 'name phone address location')
      .sort({ createdAt: 1 })
      .lean() as unknown as Promise<OrderWithRelations[]>;
  }

  countDeliveredForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number> {
    return this.orderModel.countDocuments({
      agency: agencyId,
      deliveryAgent: agentId,
      status: { $in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] },
      updatedAt: { $gte: from, $lt: to },
    });
  }

  listCustomersWaiting(agencyId: string): Promise<string[]> {
    return this.orderModel.distinct('consumer', {
      agency: agencyId,
      status: { $nin: [OrderStatus.DELIVERED, OrderStatus.COMPLETED, OrderStatus.CANCELLED] },
    });
  }

  countOpenForCustomer(agencyId: string, customerId: string): Promise<number> {
    return this.orderModel.countDocuments({
      agency: agencyId,
      consumer: customerId,
      status: { $nin: [OrderStatus.COMPLETED, OrderStatus.CANCELLED] },
    });
  }

  countActiveForAgent(agencyId: string, agentId: string): Promise<number> {
    return this.orderModel.countDocuments({
      agency: agencyId,
      deliveryAgent: agentId,
      status: {
        $in: [
          OrderStatus.ASSIGNED,
          OrderStatus.PICKED_UP,
          OrderStatus.IN_TRANSIT,
          OrderStatus.PARTIAL_DELIVERY,
        ],
      },
      restNotNeeded: { $ne: true },
    });
  }

  countPlacedSince(agencyId: string, from: Date): Promise<number> {
    return this.orderModel.countDocuments({ agency: agencyId, createdAt: { $gte: from } });
  }

  async sumCollectedForAgent(agencyId: string, agentId: string, from: Date, to: Date): Promise<number> {
    const [result] = await this.orderModel.aggregate([
      {
        $match: {
          agency: agencyId,
          deliveryAgent: agentId,
          status: { $in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] },
          updatedAt: { $gte: from, $lt: to },
        },
      },
      { $group: { _id: null, total: { $sum: '$amountCollected' } } },
    ]);
    return result?.total ?? 0;
  }

  async sumCylindersDeliveredForAgent(
    agencyId: string,
    agentId: string,
    from: Date,
    to: Date,
  ): Promise<number> {
    const [result] = await this.orderModel.aggregate([
      {
        $match: {
          agency: agencyId,
          deliveryAgent: agentId,
          status: { $in: [OrderStatus.DELIVERED, OrderStatus.COMPLETED] },
          updatedAt: { $gte: from, $lt: to },
        },
      },
      { $project: { originQuantity: { $objectToArray: '$originQuantity' } } },
      { $unwind: '$originQuantity' },
      { $group: { _id: null, total: { $sum: '$originQuantity.v' } } },
    ]);
    return result?.total ?? 0;
  }
}
