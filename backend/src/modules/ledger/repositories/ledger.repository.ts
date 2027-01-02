import { FeedQuery } from '../../../common/utils/feed.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { RepaymentMethod } from '../../../common/enums/order-status.enum';
import { LedgerEntryType } from '../../../common/enums/ledger.enum';
import { LedgerEntry } from '../schemas/ledger-entry.schema';

export type LedgerEntryRecord = LedgerEntry & { _id: string; createdAt?: Date };

export interface CreateLedgerEntryData {
  agencyId: string;
  customerId: string;
  type: LedgerEntryType;
  amount: number;
  relatedOrderId?: string | null;
  note?: string;
  method?: RepaymentMethod | null;
  /** The agent who took the money. */
  collectedBy?: string | null;
  createdBy: string;
  balanceAfter: number;
}

export interface LedgerTransactionFilters {
  customerId?: string;
  type?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

/** `customer` and `createdBy` populated with their name. */
export interface LedgerEntryWithNames extends Omit<LedgerEntryRecord, 'customer' | 'createdBy'> {
  customer: { _id: string; name: string } | null;
  createdBy: { _id: string; name: string } | null;
}

/** What a customer owed before the agency used the app. */
export const OPENING_BALANCE_NOTE = 'Opening balance';

/** Udhar money an agent took, for the owner to check at day close. */
export interface UdharTaken {
  _id: string;
  agentId: string;
  /** Null when the customer no longer exists. */
  customer: { _id: string; name: string } | null;
  amount: number;
  method: RepaymentMethod;
  at: Date;
  /** Why the app's message can't have reached the customer. Null: it could. */
  notTold: 'no_phone' | 'no_app' | null;
}

export interface LedgerRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateLedgerEntryData, ctx?: TransactionContext): Promise<LedgerEntryRecord>;
  /** Saves all of them together, and generates the ids. */
  createMany(agencyId: string, entries: CreateLedgerEntryData[], ctx: TransactionContext): Promise<void>;
  /** Most-recent-first, capped at 200 — for a customer's statement page. */
  listByCustomer(agencyId: string, customerId: string): Promise<LedgerEntryRecord[]>;
  /** Oldest first, both ends included. */
  listByCustomerInPeriod(
    agencyId: string,
    customerId: string,
    from: Date,
    to: Date,
    limit: number,
  ): Promise<LedgerEntryRecord[]>;
  /** Newest first, across all customers. */
  listByTypes(agencyId: string, types: LedgerEntryType[], query: FeedQuery): Promise<LedgerEntryWithNames[]>;
  /** Udhar customers paid back themselves. `from` is included, `before` is not. */
  sumRepayments(agencyId: string, from: Date, before: Date): Promise<number>;
  /** Udhar given or put on an order. Balances from before the agency used the app don't count. */
  sumNewUdhar(agencyId: string, from: Date, before: Date): Promise<number>;
  /** The customer's newest entry older than `date`: it holds the balance at that moment. */
  findLastBefore(agencyId: string, customerId: string, date: Date): Promise<LedgerEntryRecord | null>;
  /** Udhar cash agents took that no day close has counted yet, by agent. */
  sumUncountedCash(
    agencyId: string,
    agentId?: string,
    ctx?: TransactionContext,
  ): Promise<{ agentId: string; amount: number }[]>;
  /** Must cover exactly the entries sumUncountedCash adds up. */
  markCashCounted(
    agencyId: string,
    agentId: string,
    handoverId: string,
    ctx?: TransactionContext,
  ): Promise<void>;
  /** Each time an agent took udhar: cash not counted yet, and everything since `since`. Newest first. */
  listTakenByAgents(agencyId: string, since: Date): Promise<UdharTaken[]>;
  /** Udhar agents took from customers. `from` is included, `before` is not. */
  sumCollectedByAgents(
    agencyId: string,
    from: Date,
    before: Date,
  ): Promise<{ agentId: string; method: RepaymentMethod; amount: number }[]>;
  list(
    agencyId: string,
    filters: LedgerTransactionFilters,
  ): Promise<{ data: LedgerEntryRecord[]; total: number }>;
}

export const LEDGER_REPOSITORY = Symbol('LEDGER_REPOSITORY');
