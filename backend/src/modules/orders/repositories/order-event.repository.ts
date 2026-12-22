import { FeedQuery } from '../../../common/utils/feed.util';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { OrderEvent, OrderEventType } from '../schemas/order-event.schema';

export type OrderEventRecord = OrderEvent & { _id: string; createdAt?: Date };

export interface CreateOrderEventData {
  agencyId: string;
  orderId: string;
  type: OrderEventType;
  actorId?: string | null;
  note?: string;
  metadata?: Record<string, unknown>;
}

export interface OrderEventFilters {
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

/** `actor` and the order's `consumer` populated with their name. */
export interface OrderEventWithNames extends Omit<OrderEventRecord, 'actor' | 'order'> {
  actor: { _id: string; name: string } | null;
  order: { _id: string; consumer: { _id: string; name: string } | null } | null;
}

export interface OrderEventRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreateOrderEventData, ctx?: TransactionContext): Promise<OrderEventRecord>;
  /** Oldest-first, `actor` populated — an order's own activity timeline. */
  listForOrder(agencyId: string, orderId: string): Promise<OrderEventRecord[]>;
  /** Newest-first, paginated, `order` populated — one agent's own activity log. */
  listForActor(
    agencyId: string,
    actorId: string,
    filters: OrderEventFilters,
  ): Promise<{ data: OrderEventRecord[]; total: number }>;
  /** Newest first, across all orders. */
  listByTypes(agencyId: string, types: OrderEventType[], query: FeedQuery): Promise<OrderEventWithNames[]>;
}

export const ORDER_EVENT_REPOSITORY = Symbol('ORDER_EVENT_REPOSITORY');
