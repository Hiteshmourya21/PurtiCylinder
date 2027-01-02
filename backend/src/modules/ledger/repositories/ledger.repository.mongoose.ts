import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PaymentMethod, RepaymentMethod } from '../../../common/enums/order-status.enum';
import { LedgerEntryType } from '../../../common/enums/ledger.enum';
import { feedFilter, FeedQuery } from '../../../common/utils/feed.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { User } from '../../users/schemas/user.schema';
import { LedgerEntry, LedgerEntryDocument } from '../schemas/ledger-entry.schema';
import {
  CreateLedgerEntryData,
  LedgerEntryRecord,
  LedgerEntryWithNames,
  LedgerRepository,
  LedgerTransactionFilters,
  OPENING_BALANCE_NOTE,
  UdharTaken,
} from './ledger.repository';

@Injectable()
export class MongooseLedgerRepository implements LedgerRepository {
  constructor(
    @InjectModel(LedgerEntry.name) private readonly ledgerModel: Model<LedgerEntryDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateLedgerEntryData, ctx?: TransactionContext): Promise<LedgerEntryRecord> {
    const session = unwrapSession(ctx);
    const _id = await this.idGenerator.generateId(ENTITY_CODES.LEDGER_ENTRY, data.agencyId, session);
    const [entry] = await this.ledgerModel.create(
      [
        {
          _id,
          agency: data.agencyId,
          customer: data.customerId,
          type: data.type,
          amount: data.amount,
          relatedOrder: data.relatedOrderId ?? null,
          note: data.note,
          method: data.method ?? null,
          collectedBy: data.collectedBy ?? null,
          createdBy: data.createdBy,
          balanceAfter: data.balanceAfter,
        },
      ],
      { session },
    );
    return entry.toObject();
  }

  async createMany(
    agencyId: string,
    entries: CreateLedgerEntryData[],
    ctx: TransactionContext,
  ): Promise<void> {
    const ids = await this.idGenerator.generateIds(ENTITY_CODES.LEDGER_ENTRY, agencyId, entries.length);
    await this.ledgerModel.insertMany(
      entries.map((data, i) => ({
        _id: ids[i],
        agency: agencyId,
        customer: data.customerId,
        type: data.type,
        amount: data.amount,
        relatedOrder: null,
        note: data.note,
        createdBy: data.createdBy,
        balanceAfter: data.balanceAfter,
      })),
      { session: unwrapSession(ctx) },
    );
  }

  listByCustomer(agencyId: string, customerId: string): Promise<LedgerEntryRecord[]> {
    return this.ledgerModel
      .find({ agency: agencyId, customer: customerId })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  }

  listByCustomerInPeriod(
    agencyId: string,
    customerId: string,
    from: Date,
    to: Date,
    limit: number,
  ): Promise<LedgerEntryRecord[]> {
    return this.ledgerModel
      .find({ agency: agencyId, customer: customerId, createdAt: { $gte: from, $lte: to } })
      .sort({ createdAt: 1, _id: 1 })
      .limit(limit)
      .lean();
  }

  listByTypes(agencyId: string, types: LedgerEntryType[], query: FeedQuery): Promise<LedgerEntryWithNames[]> {
    return this.ledgerModel
      .find({
        agency: agencyId,
        type: { $in: types },
        ...(query.personId && { createdBy: query.personId }),
        ...feedFilter('createdAt', query),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit)
      .populate('customer', 'name')
      .populate('createdBy', 'name')
      .lean() as unknown as Promise<LedgerEntryWithNames[]>;
  }

  async sumRepayments(agencyId: string, from: Date, before: Date): Promise<number> {
    const [row] = await this.ledgerModel.aggregate<{ total: number }>([
      {
        $match: {
          agency: agencyId,
          type: LedgerEntryType.PAYMENT_RECEIVED,
          createdAt: { $gte: from, $lt: before },
          // An order's own entry moves money already counted, or never paid.
          // Older ones have no `relatedOrder`, only the app's own note.
          relatedOrder: null,
          note: { $not: /^(Overpayment on order #|Order #\S+ completed with fewer cylinders)/ },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    return row ? -row.total : 0;
  }

  async sumNewUdhar(agencyId: string, from: Date, before: Date): Promise<number> {
    const [row] = await this.ledgerModel.aggregate<{ total: number }>([
      {
        $match: {
          agency: agencyId,
          type: { $in: [LedgerEntryType.UDHAR_GIVEN, LedgerEntryType.ORDER_CREDIT_CHARGE] },
          createdAt: { $gte: from, $lt: before },
          note: { $ne: OPENING_BALANCE_NOTE },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    return row?.total ?? 0;
  }

  findLastBefore(agencyId: string, customerId: string, date: Date): Promise<LedgerEntryRecord | null> {
    return this.ledgerModel
      .findOne({ agency: agencyId, customer: customerId, createdAt: { $lt: date } })
      .sort({ createdAt: -1, _id: -1 })
      .lean();
  }

  async sumUncountedCash(
    agencyId: string,
    agentId?: string,
    ctx?: TransactionContext,
  ): Promise<{ agentId: string; amount: number }[]> {
    const rows = await this.ledgerModel
      .aggregate<{ _id: string; total: number }>([
        {
          $match: {
            agency: agencyId,
            collectedBy: agentId ?? { $type: 'string' },
            method: PaymentMethod.CASH,
            handover: null,
          },
        },
        { $group: { _id: '$collectedBy', total: { $sum: '$amount' } } },
      ])
      .session(unwrapSession(ctx) ?? null);
    return rows.map((row) => ({ agentId: row._id, amount: -row.total }));
  }

  async markCashCounted(
    agencyId: string,
    agentId: string,
    handoverId: string,
    ctx?: TransactionContext,
  ): Promise<void> {
    await this.ledgerModel.updateMany(
      { agency: agencyId, collectedBy: agentId, method: PaymentMethod.CASH, handover: null },
      { $set: { handover: handoverId } },
      { session: unwrapSession(ctx) },
    );
  }

  async listTakenByAgents(agencyId: string, since: Date): Promise<UdharTaken[]> {
    const entries = await this.ledgerModel
      .find({
        agency: agencyId,
        collectedBy: { $type: 'string' },
        $or: [{ createdAt: { $gte: since } }, { method: PaymentMethod.CASH, handover: null }],
      })
      .sort({ createdAt: -1, _id: -1 })
      .populate('customer', 'name phone legalConsent')
      .lean();
    return entries.map((entry) => {
      const customer = entry.customer as unknown as Pick<User, 'name' | 'phone' | 'legalConsent'> & {
        _id: string;
      };
      return {
        _id: entry._id,
        agentId: entry.collectedBy as string,
        customer: customer && { _id: customer._id, name: customer.name },
        amount: -entry.amount,
        method: entry.method as RepaymentMethod,
        at: (entry as LedgerEntryRecord).createdAt as Date,
        // Accepting the terms is the first thing anyone does in the app.
        notTold: !customer?.phone ? 'no_phone' : !customer.legalConsent ? 'no_app' : null,
      };
    });
  }

  async sumCollectedByAgents(
    agencyId: string,
    from: Date,
    before: Date,
  ): Promise<{ agentId: string; method: RepaymentMethod; amount: number }[]> {
    const rows = await this.ledgerModel.aggregate<{
      _id: { agentId: string; method: RepaymentMethod };
      total: number;
    }>([
      {
        $match: {
          agency: agencyId,
          collectedBy: { $type: 'string' },
          createdAt: { $gte: from, $lt: before },
        },
      },
      { $group: { _id: { agentId: '$collectedBy', method: '$method' }, total: { $sum: '$amount' } } },
    ]);
    return rows.map((row) => ({ ...row._id, amount: -row.total }));
  }

  async list(
    agencyId: string,
    filters: LedgerTransactionFilters,
  ): Promise<{ data: LedgerEntryRecord[]; total: number }> {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (filters.customerId) filter.customer = filters.customerId;
    if (filters.type) filter.type = filters.type;
    const range = normalizeDateRange(filters.from, filters.to);
    if (range) filter.createdAt = range;
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);

    const [data, total] = await Promise.all([
      this.ledgerModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('customer', 'name phone')
        .populate('createdBy', 'name')
        .lean(),
      this.ledgerModel.countDocuments(filter),
    ]);
    return { data, total };
  }
}
