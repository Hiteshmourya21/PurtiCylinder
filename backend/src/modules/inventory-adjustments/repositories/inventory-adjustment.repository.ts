import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { FeedQuery } from '../../../common/utils/feed.util';
import {
  InventoryAdjustment,
  InventoryAdjustmentLine,
  InventoryAdjustmentTargetType,
} from '../schemas/inventory-adjustment.schema';

export type InventoryAdjustmentRecord = InventoryAdjustment & { _id: string; createdAt?: Date };

export interface InventoryAdjustmentWithRefs extends Omit<
  InventoryAdjustmentRecord,
  'target' | 'warehouse' | 'performedBy'
> {
  target: { _id: string; name: string } | string;
  warehouse: { _id: string; name: string } | string | null;
  performedBy: { _id: string; name: string } | string;
}

export interface CreateInventoryAdjustmentData {
  agencyId: string;
  targetType: InventoryAdjustmentTargetType;
  targetId: string;
  warehouseId: string | null;
  changes: InventoryAdjustmentLine[];
  reason: string;
  adjustWarehouse: boolean;
  performedBy: string;
}

export interface InventoryAdjustmentFilters {
  targetId?: string;
  page?: number;
  limit?: number;
}

export interface InventoryAdjustmentRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateInventoryAdjustmentData, ctx?: TransactionContext): Promise<InventoryAdjustmentRecord>;
  list(
    agencyId: string,
    filters: InventoryAdjustmentFilters,
  ): Promise<{ data: InventoryAdjustmentWithRefs[]; total: number }>;
  /** Newest first, only those that did not also move warehouse stock. */
  listFeed(agencyId: string, query: FeedQuery): Promise<InventoryAdjustmentWithRefs[]>;
}

export const INVENTORY_ADJUSTMENT_REPOSITORY = Symbol('INVENTORY_ADJUSTMENT_REPOSITORY');
