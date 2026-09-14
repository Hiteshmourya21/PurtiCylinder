import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model } from 'mongoose';
import { LedgerEntryType } from '../../common/enums/ledger.enum';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { normalizeDateRange } from '../../common/utils/date-range.util';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { LedgerEntry, LedgerEntryDocument } from './schemas/ledger-entry.schema';
import { User, UserDocument } from '../users/schemas/user.schema';

export interface RecordLedgerEntryInput {
  agencyId: string;
  customerId: string;
  type: LedgerEntryType;
  amount: number; // positive increases the balance owed, negative decreases it
  relatedOrderId?: string | null;
  note?: string;
  createdBy: string;
  /** For udhar_given / order_credit_charge: check the customer's udhar ceiling. */
  enforceLimit?: boolean;
  /**
   * When enforceLimit trips, throw (the historical behavior — used by
   * admin's own manual "give udhar" action) rather than letting the entry
   * through with `exceededLimit: true` on the result. Delivery-time credit
   * charges pass `false` here: the debt is real regardless of the limit, so
   * it's recorded either way — the limit instead blocks the *order* from
   * being marked complete until resolved (see OrdersService.verifyAdmin).
   * Defaults to true to preserve existing call sites' behavior.
   */
  blockOnExceed?: boolean;
}

export interface RecordLedgerEntryResult {
  entry: LedgerEntryDocument;
  exceededLimit: boolean;
}

@Injectable()
export class LedgerService {
  constructor(
    @InjectModel(LedgerEntry.name) private readonly ledgerModel: Model<LedgerEntryDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  /**
   * Pass `existingSession` when calling this from inside a transaction the
   * caller already owns (e.g. OrdersService.deliver()) — starting a second,
   * independent transaction here would try to lock the same customer
   * document from two sessions at once and deadlock (each waits for the
   * other to commit). Without one, this manages its own transaction as
   * usual (e.g. a standalone udhar/repayment call from LedgerController).
   */
  async recordEntry(
    input: RecordLedgerEntryInput,
    existingSession?: ClientSession,
  ): Promise<RecordLedgerEntryResult> {
    const blockOnExceed = input.blockOnExceed ?? true;

    const runBody = async (session: ClientSession) => {
      const customer = await this.userModel.findById(input.customerId).session(session);
      if (!customer) {
        throw new ConflictAppException('LEDGER_CUSTOMER_NOT_FOUND', 'Customer not found.');
      }

      const nextBalance = (customer.udharBalanceCache ?? 0) + input.amount;
      let exceededLimit = false;

      if (input.enforceLimit && input.amount > 0 && customer.udharLimit != null) {
        exceededLimit = nextBalance > customer.udharLimit;
        if (exceededLimit && blockOnExceed) {
          throw new ConflictAppException(
            'UDHAR_LIMIT_EXCEEDED',
            `This would exceed the customer's udhar limit of ${customer.udharLimit}.`,
          );
        }
      }

      const _id = await this.idGenerator.generateId(ENTITY_CODES.LEDGER_ENTRY, input.agencyId, session);
      const [entry] = await this.ledgerModel.create(
        [
          {
            _id,
            agency: input.agencyId,
            customer: input.customerId,
            type: input.type,
            amount: input.amount,
            relatedOrder: input.relatedOrderId ?? null,
            note: input.note,
            createdBy: input.createdBy,
            balanceAfter: nextBalance,
          },
        ],
        { session },
      );

      customer.udharBalanceCache = nextBalance;
      await customer.save({ session });

      return { entry, exceededLimit };
    };

    if (existingSession) {
      return runBody(existingSession);
    }

    const session = await this.connection.startSession();
    try {
      let created: RecordLedgerEntryResult;
      await session.withTransaction(async () => {
        created = await runBody(session);
      });
      return created!;
    } finally {
      await session.endSession();
    }
  }

  async giveUdhar(
    params: { agencyId: string; customerId: string; amount: number; note?: string; createdBy: string },
    session?: ClientSession,
  ) {
    if (params.amount <= 0) {
      throw new ConflictAppException('INVALID_AMOUNT', 'Amount must be greater than zero.');
    }
    return this.recordEntry(
      {
        ...params,
        type: LedgerEntryType.UDHAR_GIVEN,
        enforceLimit: true,
      },
      session,
    );
  }

  async recordRepayment(
    params: { agencyId: string; customerId: string; amount: number; note?: string; createdBy: string },
    session?: ClientSession,
  ) {
    if (params.amount <= 0) {
      throw new ConflictAppException('INVALID_AMOUNT', 'Amount must be greater than zero.');
    }
    return this.recordEntry(
      {
        ...params,
        amount: -params.amount,
        type: LedgerEntryType.PAYMENT_RECEIVED,
      },
      session,
    );
  }

  /**
   * Called from OrdersService.deliver() when an agent records a credit
   * (udhar) payment — `blockOnExceed: false` so a real-world delivery is
   * never blocked by a limit check; the debt is recorded regardless, and
   * `exceededLimit` tells the caller to alert admin+customer. The limit is
   * instead enforced at order completion (verifyAdmin), giving admin/the
   * customer a chance to resolve it before the order can close.
   */
  async chargeOrderToCredit(
    params: { agencyId: string; customerId: string; amount: number; orderId: string; createdBy: string },
    session?: ClientSession,
  ) {
    return this.recordEntry(
      {
        agencyId: params.agencyId,
        customerId: params.customerId,
        amount: params.amount,
        relatedOrderId: params.orderId,
        createdBy: params.createdBy,
        type: LedgerEntryType.ORDER_CREDIT_CHARGE,
        enforceLimit: true,
        blockOnExceed: false,
      },
      session,
    );
  }

  async getCustomerStatement(agencyId: string, customerId: string) {
    const entries = await this.ledgerModel
      .find({ agency: agencyId, customer: customerId })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    const customer = await this.userModel.findOne({ _id: customerId, agency: agencyId }).lean();
    return {
      currentBalance: customer?.udharBalanceCache ?? 0,
      udharLimit: customer?.udharLimit ?? null,
      entries,
    };
  }

  /** Platform-wide (per-agency) "amount to receive" figure for the admin dashboard. */
  async getOutstandingTotal(agencyId: string) {
    const result = await this.userModel.aggregate([
      { $match: { agency: agencyId, udharBalanceCache: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$udharBalanceCache' }, customerCount: { $sum: 1 } } },
    ]);
    return {
      totalOutstanding: result[0]?.total ?? 0,
      customersWithBalance: result[0]?.customerCount ?? 0,
    };
  }

  /** Agency-wide transaction/payment ledger for the admin Transactions page. */
  async listTransactions(
    agencyId: string,
    params: { customerId?: string; type?: string; from?: string; to?: string; page?: number; limit?: number } = {},
  ) {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (params.customerId) filter.customer = params.customerId;
    if (params.type) filter.type = params.type;
    const range = normalizeDateRange(params.from, params.to);
    if (range) filter.createdAt = range;
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 50, 200);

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
    return { data, total, page, limit };
  }
}
