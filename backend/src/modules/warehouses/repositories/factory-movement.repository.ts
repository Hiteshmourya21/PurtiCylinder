import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { FeedQuery } from '../../../common/utils/feed.util';
import { FactoryCost, FactoryMovement } from '../schemas/factory-movement.schema';
import { FactoryMovementType } from '../../../common/enums/ledger.enum';

export type FactoryMovementRecord = FactoryMovement & { _id: string; orderedAt?: Date };

export interface CreateFactoryMovementData {
  agencyId: string;
  warehouseId: string;
  type: FactoryMovementType;
  filledChange: Record<string, number>;
  emptyChange: Record<string, number>;
  faultyChange?: Record<string, number>;
  factoryChange?: Record<string, number>;
  cost?: FactoryCost | null;
  refund?: number | null;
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

interface Named {
  _id: string;
  name: string;
}

/** People and warehouses with their names. */
export interface FactoryMovementWithNames extends Omit<
  FactoryMovementRecord,
  'warehouse' | 'relatedWarehouse' | 'relatedAgent' | 'recordedBy'
> {
  warehouse: Named | null;
  relatedWarehouse: Named | null;
  relatedAgent: Named | null;
  recordedBy: Named | null;
}

/** Money paid to the factory and got back from it, by movement. */
export interface FactoryPayment {
  _id: string;
  at: Date;
  type: FactoryMovementType;
  paid: number;
  refund: number;
  note?: string;
}

export interface FactoryMovementRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateFactoryMovementData, ctx?: TransactionContext): Promise<FactoryMovementRecord>;
  list(agencyId: string, filters: MovementFilters): Promise<{ data: FactoryMovementRecord[]; total: number }>;
  /** Newest first. A warehouse matches on both sides of a transfer. */
  listFeed(
    agencyId: string,
    types: FactoryMovementType[],
    query: FeedQuery,
    warehouseId?: string,
  ): Promise<FactoryMovementWithNames[]>;
  /** Only movements with money. `from` is included, `before` is not. */
  listPayments(agencyId: string, from: Date, before: Date): Promise<FactoryPayment[]>;
  /** All cylinders ever moved by this kind of movement, by size. */
  sumStockChange(agencyId: string, type: FactoryMovementType): Promise<Record<string, number>>;
}

export const FACTORY_MOVEMENT_REPOSITORY = Symbol('FACTORY_MOVEMENT_REPOSITORY');
