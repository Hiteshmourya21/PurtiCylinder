import { TransactionContext } from '../../../common/persistence/transaction.interface';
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
}

export const CYLINDER_TRANSACTION_REPOSITORY = Symbol('CYLINDER_TRANSACTION_REPOSITORY');
