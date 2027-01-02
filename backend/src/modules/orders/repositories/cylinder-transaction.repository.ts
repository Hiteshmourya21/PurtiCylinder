import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { FeedQuery } from '../../../common/utils/feed.util';
import { CylinderTransaction } from '../schemas/cylinder-transaction.schema';
import { CylinderMovementType } from '../../../common/enums/ledger.enum';

export type CylinderTransactionRecord = CylinderTransaction & { _id: string; createdAt?: Date };

export interface CreateCylinderTransactionData {
  agencyId: string;
  orderId?: string | null;
  type: CylinderMovementType;
  from: string;
  to: string;
  cylinders: Record<string, number>;
  approvedBy?: string;
}

export interface CylinderTransactionWithNames extends Omit<
  CylinderTransactionRecord,
  'from' | 'to' | 'approvedBy'
> {
  from: { _id: string; name: string } | null;
  to: { _id: string; name: string } | null;
  approvedBy?: { _id: string; name: string } | null;
}

export interface CylinderTransactionRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateCylinderTransactionData, ctx?: TransactionContext): Promise<CylinderTransactionRecord>;
  /** DROP transactions this agent was the source of, and PICKUP transactions this agent was the destination of — for their performance tab. */
  getAgentStats(
    agencyId: string,
    agentId: string,
    dateRange?: { from?: string; to?: string },
  ): Promise<{ delivered: CylinderTransactionRecord[]; collected: CylinderTransactionRecord[] }>;
  /** Newest first. Visits without cylinders are left out. */
  listFeed(agencyId: string, query: FeedQuery): Promise<CylinderTransactionWithNames[]>;
  /** What customers received in [from, before): different orders, and cylinders in all. */
  sumDelivered(agencyId: string, from: Date, before: Date): Promise<{ orders: number; cylinders: number }>;
  /** When each customer last got cylinders: one date per order, newest first, at most 15 each. */
  listDeliveryDates(agencyId: string, since: Date): Promise<{ customerId: string; dates: Date[] }[]>;
}

export const CYLINDER_TRANSACTION_REPOSITORY = Symbol('CYLINDER_TRANSACTION_REPOSITORY');
