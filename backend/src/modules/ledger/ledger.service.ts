import { Inject, Injectable, Logger } from '@nestjs/common';
import { FeedQuery } from '../../common/utils/feed.util';
import { RepaymentMethod } from '../../common/enums/order-status.enum';
import { LedgerEntryType } from '../../common/enums/ledger.enum';
import { ConflictAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { Role } from '../../common/enums/role.enum';
import { AgenciesService } from '../agencies/agencies.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { resolvePermissions } from '../users/permissions/personal-permissions';
import { UsersService } from '../users/users.service';
import {
  LEDGER_REPOSITORY,
  LedgerEntryRecord,
  LedgerRepository,
  OPENING_BALANCE_NOTE,
} from './repositories/ledger.repository';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

export interface RecordLedgerEntryInput {
  agencyId: string;
  customerId: string;
  type: LedgerEntryType;
  amount: number; // positive increases the balance owed, negative decreases it
  relatedOrderId?: string | null;
  note?: string;
  method?: RepaymentMethod | null;
  collectedBy?: string | null;
  /** Refuse to take more than the customer owes. */
  upToBalance?: boolean;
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
  entry: LedgerEntryRecord;
  exceededLimit: boolean;
}

/** About ten sheets of paper. */
const STATEMENT_MAX_ENTRIES = 500;

// An order put on udhar is left out: the order's own payment event already says so.
const MONEY_HISTORY_TYPES: Partial<Record<LedgerEntryType, string>> = {
  [LedgerEntryType.UDHAR_GIVEN]: 'udhar_given',
  [LedgerEntryType.PAYMENT_RECEIVED]: 'repayment',
  [LedgerEntryType.ADJUSTMENT]: 'adjustment',
};

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(
    @Inject(LEDGER_REPOSITORY) private readonly ledger: LedgerRepository,
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
    private readonly notificationsService: NotificationsService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  /**
   * Pass `existingCtx` when calling this from inside a transaction the
   * caller already owns (e.g. OrdersService.deliver()) — starting a second,
   * independent transaction here would try to lock the same customer
   * document from two sessions at once and deadlock (each waits for the
   * other to commit). Without one, this manages its own transaction as
   * usual (e.g. a standalone udhar/repayment call from LedgerController).
   */
  async recordEntry(
    input: RecordLedgerEntryInput,
    existingCtx?: TransactionContext,
  ): Promise<RecordLedgerEntryResult> {
    const blockOnExceed = input.blockOnExceed ?? true;

    const runBody = async (ctx: TransactionContext) => {
      const customer = await this.usersService.findByIdOrThrow(input.customerId, ctx);
      // Every ledger write passes through here, so one agency can never touch another's khata.
      assertSameAgency(customer.agency, input.agencyId, 'USER_NOT_IN_AGENCY');

      const nextBalance = (customer.udharBalanceCache ?? 0) + input.amount;
      let exceededLimit = false;

      if (input.upToBalance && nextBalance < -0.005) {
        throw new ConflictAppException('MORE_THAN_UDHAR', 'This is more than the customer owes.');
      }

      if (input.enforceLimit && input.amount > 0 && customer.udharLimit != null) {
        exceededLimit = nextBalance > customer.udharLimit;
        if (exceededLimit && blockOnExceed) {
          throw new ConflictAppException(
            'UDHAR_LIMIT_EXCEEDED',
            `This would exceed the customer's udhar limit of ${customer.udharLimit}.`,
          );
        }
      }

      const entry = await this.ledger.create(
        {
          agencyId: input.agencyId,
          customerId: input.customerId,
          type: input.type,
          amount: input.amount,
          relatedOrderId: input.relatedOrderId ?? null,
          note: input.note,
          method: input.method ?? null,
          collectedBy: input.collectedBy ?? null,
          createdBy: input.createdBy,
          balanceAfter: nextBalance,
        },
        ctx,
      );

      await this.usersService.setUdharBalance(input.customerId, nextBalance, ctx);

      return { entry, exceededLimit };
    };

    if (existingCtx) {
      return runBody(existingCtx);
    }
    return this.unitOfWork.runInTransaction(runBody);
  }

  async giveUdhar(
    params: { agencyId: string; customerId: string; amount: number; note?: string; createdBy: string },
    ctx?: TransactionContext,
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
      ctx,
    );
  }

  async recordRepayment(
    params: {
      agencyId: string;
      customerId: string;
      amount: number;
      note?: string;
      /** How it was paid, when the customer really paid. */
      method?: RepaymentMethod;
      createdBy: string;
      /** Set when an order's own bill caused it, so it is not counted as new money. */
      relatedOrderId?: string;
    },
    ctx?: TransactionContext,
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
      ctx,
    );
  }

  /**
   * An agent takes udhar money from a customer. It counts at once, and the
   * customer is told, so a wrong amount doesn't stay unseen. Cash stays with the
   * agent until the day close counts it (see AgentCashService).
   */
  async collectByAgent(params: {
    agencyId: string;
    agentId: string;
    customerId: string;
    amount: number;
    method: RepaymentMethod;
    note?: string;
  }): Promise<LedgerEntryRecord> {
    const { agencyId, agentId, customerId, amount, method, note } = params;
    const [agency, agent, customer] = await Promise.all([
      this.agenciesService.findByIdOrThrow(agencyId),
      this.usersService.findByIdOrThrow(agentId),
      this.usersService.findByIdScopedOrThrow(customerId, agencyId),
    ]);
    if (!resolvePermissions(agency.config, agent).agentsCanCollectUdhar) {
      throw new ForbiddenAppException('COLLECTING_UDHAR_OFF', 'Your agency does not let you collect udhar.');
    }
    if (customer.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }
    const { entry } = await this.recordEntry({
      agencyId,
      customerId,
      type: LedgerEntryType.PAYMENT_RECEIVED,
      amount: -amount,
      method,
      note,
      createdBy: agentId,
      collectedBy: agentId,
      upToBalance: true,
    });
    // Already saved, so a failed message must not look like a failed payment.
    await this.notificationsService
      .create({
        agencyId,
        recipientId: customerId,
        type: NotificationType.PAYMENT_RECEIVED,
        title: 'Udhar payment received',
        message: `${agent.name} took ${rupees(amount)} from you. Your udhar is now ${rupees(entry.balanceAfter)}. If this is wrong, call your agency.`,
      })
      .catch(() => this.logger.warn(`Could not tell a customer about a repayment, agency ${agencyId}`));
    return entry;
  }

  sumUncountedCash(agencyId: string, agentId?: string, ctx?: TransactionContext) {
    return this.ledger.sumUncountedCash(agencyId, agentId, ctx);
  }

  markCashCounted(agencyId: string, agentId: string, handoverId: string, ctx?: TransactionContext) {
    return this.ledger.markCashCounted(agencyId, agentId, handoverId, ctx);
  }

  listTakenByAgents(agencyId: string, since: Date) {
    return this.ledger.listTakenByAgents(agencyId, since);
  }

  sumCollectedByAgents(agencyId: string, from: Date, before: Date) {
    return this.ledger.sumCollectedByAgents(agencyId, from, before);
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
    ctx?: TransactionContext,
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
      ctx,
    );
  }

  /** An order paid from what the customer had paid ahead (a balance below zero). */
  async useAdvance(
    params: { agencyId: string; customerId: string; amount: number; orderId: string; createdBy: string },
    ctx: TransactionContext,
  ) {
    return this.recordEntry(
      {
        agencyId: params.agencyId,
        customerId: params.customerId,
        amount: params.amount,
        relatedOrderId: params.orderId,
        createdBy: params.createdBy,
        type: LedgerEntryType.ADVANCE_USED,
      },
      ctx,
    );
  }

  /**
   * What brand-new customers already owed before the agency used the app. The
   * caller has just created them with this balance, in the same transaction.
   */
  async recordOpeningBalances(
    agencyId: string,
    createdBy: string,
    balances: { customerId: string; amount: number }[],
    ctx: TransactionContext,
  ): Promise<void> {
    if (balances.length === 0) return;
    await this.ledger.createMany(
      agencyId,
      balances.map(({ customerId, amount }) => ({
        agencyId,
        customerId,
        type: LedgerEntryType.UDHAR_GIVEN,
        amount,
        note: OPENING_BALANCE_NOTE,
        createdBy,
        balanceAfter: amount,
      })),
      ctx,
    );
  }

  async getCustomerStatement(agencyId: string, customerId: string) {
    const [entries, customer] = await Promise.all([
      this.ledger.listByCustomer(agencyId, customerId),
      this.usersService.findByIdScopedOrNull(customerId, agencyId),
    ]);
    return {
      currentBalance: customer?.udharBalanceCache ?? 0,
      udharLimit: customer?.udharLimit ?? null,
      entries,
    };
  }

  async getPeriodStatement(agencyId: string, customerId: string, from: Date, to: Date) {
    const [entries, before] = await Promise.all([
      this.ledger.listByCustomerInPeriod(agencyId, customerId, from, to, STATEMENT_MAX_ENTRIES + 1),
      this.ledger.findLastBefore(agencyId, customerId, from),
    ]);
    // Refused rather than cut short: a statement with missing rows is wrong.
    if (entries.length > STATEMENT_MAX_ENTRIES) {
      throw new ConflictAppException(
        'STATEMENT_TOO_LONG',
        'There are too many entries in these dates. Choose a shorter period.',
      );
    }
    const openingBalance = entries.length
      ? entries[0].balanceAfter - entries[0].amount
      : (before?.balanceAfter ?? 0);
    return { openingBalance, closingBalance: entries.at(-1)?.balanceAfter ?? openingBalance, entries };
  }

  /** Platform-wide (per-agency) "amount to receive" figure for the admin dashboard. */
  async listForMoneyHistory(agencyId: string, query: FeedQuery) {
    const entries = await this.ledger.listByTypes(
      agencyId,
      Object.keys(MONEY_HISTORY_TYPES) as LedgerEntryType[],
      query,
    );
    return entries.map((entry) => ({
      _id: entry._id,
      at: entry.createdAt as Date,
      type: MONEY_HISTORY_TYPES[entry.type]!,
      actor: entry.createdBy,
      customer: entry.customer,
      agent: null,
      order: entry.relatedOrder,
      // The type says whether it was given or paid back; only a correction needs its sign.
      amount: entry.type === LedgerEntryType.ADJUSTMENT ? entry.amount : Math.abs(entry.amount),
      expected: null,
      method: entry.method ?? null,
      note: entry.note ?? null,
    }));
  }

  /** Udhar customers paid back, apart from what was taken on an order. */
  sumRepayments(agencyId: string, from: Date, before: Date): Promise<number> {
    return this.ledger.sumRepayments(agencyId, from, before);
  }

  sumNewUdhar(agencyId: string, from: Date, before: Date): Promise<number> {
    return this.ledger.sumNewUdhar(agencyId, from, before);
  }

  getOutstandingTotal(agencyId: string) {
    return this.usersService.getUdharOutstandingSummary(agencyId);
  }

  /** Agency-wide transaction/payment ledger for the admin Transactions page. */
  async listTransactions(
    agencyId: string,
    params: {
      customerId?: string;
      type?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 50, 200);
    const { data, total } = await this.ledger.list(agencyId, params);
    return { data, total, page, limit };
  }
}
