import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { FactoryMovement } from '../schemas/factory-movement.schema';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';

export type FactoryMovementRecord = FactoryMovement & { _id: string; orderedAt?: Date };

export interface CreateFactoryMovementData {
  agencyId: string;
  warehouseId: string;
  type: FactoryMovementType;
  filledChange: Record<string, number>;
  emptyChange: Record<string, number>;
  faultyChange?: Record<string, number>;
  recordedBy: string;
  relatedWarehouse?: string | null;
  relatedOrder?: string | null;
  relatedAgent?: string | null;
  note?: string;
}

export interface MovementFilters {
  warehouseId?: string;
  type?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface FactoryMovementRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateFactoryMovementData, ctx?: TransactionContext): Promise<FactoryMovementRecord>;
  list(agencyId: string, filters: MovementFilters): Promise<{ data: FactoryMovementRecord[]; total: number }>;
}

export const FACTORY_MOVEMENT_REPOSITORY = Symbol('FACTORY_MOVEMENT_REPOSITORY');
