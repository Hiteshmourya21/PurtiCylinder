import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { Warehouse } from '../schemas/warehouse.schema';

export type WarehouseRecord = Warehouse & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface CreateWarehouseData {
  agencyId: string;
  name: string;
  address?: string;
  isDefault: boolean;
}

export interface StockUpdate {
  filledStock?: Record<string, number>;
  emptyStock?: Record<string, number>;
  faultyStock?: Record<string, number>;
}

export interface WarehouseRepository {
  countByAgency(agencyId: string): Promise<number>;
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateWarehouseData, ctx?: TransactionContext): Promise<WarehouseRecord>;
  findAllByAgency(agencyId: string): Promise<WarehouseRecord[]>;
  findById(id: string, ctx?: TransactionContext): Promise<WarehouseRecord | null>;
  findDefaultOrFirst(agencyId: string): Promise<WarehouseRecord | null>;
  /** Atomic $set of the caller-computed final stock map(s). */
  setStock(id: string, data: StockUpdate, ctx?: TransactionContext): Promise<WarehouseRecord | null>;
}

export const WAREHOUSE_REPOSITORY = Symbol('WAREHOUSE_REPOSITORY');
