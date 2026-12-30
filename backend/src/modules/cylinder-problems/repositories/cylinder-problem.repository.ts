import { TransactionContext } from '../../../common/persistence/transaction.interface';
import {
  CylinderProblem,
  CylinderProblemKind,
  CylinderProblemStatus,
  CylinderProblemWish,
} from '../schemas/cylinder-problem.schema';

export type CylinderProblemRecord = CylinderProblem & { _id: string; createdAt?: Date };

export interface CreateCylinderProblemData {
  agency: string;
  customer: string;
  order: string;
  cylinderType: string;
  quantity: number;
  problem: CylinderProblemKind;
  note: string | null;
  wish: CylinderProblemWish;
  reportedBy: string;
}

export interface CylinderProblemFilters {
  orderId?: string;
  customerId?: string;
  agentId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface CylinderProblemRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateCylinderProblemData, ctx?: TransactionContext): Promise<CylinderProblemRecord>;
  findById(id: string): Promise<CylinderProblemRecord | null>;
  /** Newest first, `customer` and `agent` populated. */
  list(
    agencyId: string,
    filters: CylinderProblemFilters,
  ): Promise<{ data: CylinderProblemRecord[]; total: number }>;
  /** How many of this order and size were already reported and not refused. */
  countReported(
    agencyId: string,
    orderId: string,
    cylinderType: string,
    ctx?: TransactionContext,
  ): Promise<number>;
  countOpen(agencyId: string, userId: string): Promise<number>;
  /** Null when it left these statuses, or this agent, meanwhile. */
  updateIf(
    id: string,
    where: { status: CylinderProblemStatus[]; agent?: string },
    patch: Partial<CylinderProblemRecord>,
    ctx?: TransactionContext,
  ): Promise<CylinderProblemRecord | null>;
  eraseForCustomer(agencyId: string, customerId: string): Promise<void>;
}

export const CYLINDER_PROBLEM_REPOSITORY = Symbol('CYLINDER_PROBLEM_REPOSITORY');
