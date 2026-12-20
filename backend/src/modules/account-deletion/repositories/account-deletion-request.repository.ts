import { Role } from '../../../common/enums/role.enum';
import { AccountDeletionRequest } from '../schemas/account-deletion-request.schema';

export type AccountDeletionRequestRecord = AccountDeletionRequest;

export interface DeletionRequestDetails {
  agencyId: string;
  userId: string;
  role: Role;
  requestedBy: string;
}

/** `user` and `agency` are null when the document no longer exists. */
export type DeletionRequestWithNames = Omit<AccountDeletionRequest, 'user' | 'agency'> & {
  user: { _id: string; name: string } | null;
  agency: { _id: string; name: string; owner: string } | null;
};

export interface AccountDeletionRequestRepository {
  /** The person's waiting request, created if there is none. Asking twice gives the same one. */
  open(data: DeletionRequestDetails): Promise<{ request: AccountDeletionRequestRecord; isNew: boolean }>;
  findWaiting(userId: string): Promise<AccountDeletionRequestRecord | null>;
  findWaitingById(id: string): Promise<AccountDeletionRequestRecord | null>;
  /** Oldest first, all agencies. */
  listWaiting(): Promise<AccountDeletionRequestRecord[]>;
  listWaitingWithNames(limit: number): Promise<DeletionRequestWithNames[]>;
  finish(userId: string, status: 'done' | 'cancelled'): Promise<void>;
}

export const ACCOUNT_DELETION_REQUEST_REPOSITORY = Symbol('ACCOUNT_DELETION_REQUEST_REPOSITORY');
