import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { PickupRequest, PickupRequestStatus } from '../schemas/pickup-request.schema';

export type PickupRequestRecord = PickupRequest & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface CreatePickupRequestData {
  agencyId: string;
  agentId: string;
  customerId: string;
  cylinderTypes: string[];
  snapshotQuantities: Record<string, number>;
  requestedQuantities: Record<string, number>;
  noPhone: boolean;
}

export interface PickupRequestFilters {
  status?: string;
  page?: number;
  limit?: number;
}

export interface ResolvePickupRequestData {
  status: PickupRequestStatus;
  respondedAt: Date;
  answeredBy: string;
  collectedQuantities?: Record<string, number>;
}

export interface PickupRequestRepository {
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: CreatePickupRequestData, ctx?: TransactionContext): Promise<PickupRequestRecord>;
  findById(id: string): Promise<PickupRequestRecord | null>;
  /** `customer` and `answeredBy` populated. */
  listForAgent(
    agencyId: string,
    agentId: string,
    filters: PickupRequestFilters,
  ): Promise<{ data: PickupRequestRecord[]; total: number }>;
  /** `agent` populated. */
  listForCustomer(
    agencyId: string,
    customerId: string,
    filters: PickupRequestFilters,
  ): Promise<{ data: PickupRequestRecord[]; total: number }>;
  /** Waiting for the office: the customer has no phone. Newest first, `agent` and `customer` populated. */
  listForOffice(agencyId: string, limit: number): Promise<PickupRequestRecord[]>;
  /** Null when it was already answered. */
  resolve(
    id: string,
    data: ResolvePickupRequestData,
    ctx?: TransactionContext,
  ): Promise<PickupRequestRecord | null>;
}

export const PICKUP_REQUEST_REPOSITORY = Symbol('PICKUP_REQUEST_REPOSITORY');
