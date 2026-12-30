import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import {
  PendingManagerAction,
  PendingManagerActionStatus,
  PendingManagerActionTargetType,
} from '../schemas/pending-manager-action.schema';

export type PendingManagerActionRecord = PendingManagerAction & {
  _id: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export interface CreatePendingManagerActionData {
  agencyId: string;
  managerId: string;
  managerName: string;
  permission: ManagerPermissionKey;
  targetType: PendingManagerActionTargetType;
  targetId: string | null;
  summary: string;
  payload: Record<string, unknown>;
}

export interface ListPendingManagerActionFilters {
  status?: PendingManagerActionStatus;
  managerId?: string;
  page?: number;
  limit?: number;
}

export interface PendingManagerActionRepository {
  create(data: CreatePendingManagerActionData): Promise<PendingManagerActionRecord>;
  findById(id: string): Promise<PendingManagerActionRecord | null>;
  listForAgency(
    agencyId: string,
    filters: ListPendingManagerActionFilters,
  ): Promise<{ data: PendingManagerActionRecord[]; total: number }>;
  /** Null when it was already decided. */
  decide(
    id: string,
    status: 'approved' | 'rejected',
    decidedBy: string,
    decidedByName: string,
    rejectionReason: string | null,
  ): Promise<PendingManagerActionRecord | null>;
  reopen(id: string): Promise<void>;
  /** Removes this person's name and any profile edit about them. An edit still waiting is rejected. */
  eraseUser(agencyId: string, userId: string): Promise<void>;
}

export const PENDING_MANAGER_ACTION_REPOSITORY = Symbol('PENDING_MANAGER_ACTION_REPOSITORY');
