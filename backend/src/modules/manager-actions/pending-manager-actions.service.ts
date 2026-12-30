import { Inject, Injectable } from '@nestjs/common';
import { NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import {
  CreatePendingManagerActionData,
  ListPendingManagerActionFilters,
  PENDING_MANAGER_ACTION_REPOSITORY,
  PendingManagerActionRecord,
  PendingManagerActionRepository,
} from './repositories/pending-manager-action.repository';

/**
 * Owns the PendingManagerAction queue's create/read/decide primitives —
 * the "defer" half of the 2-step-verification workflow. The "replay on
 * approve" half (calling back into Orders/Warehouses/InventoryAdjustments/
 * Users to actually perform the deferred action) lives in
 * ManagerApprovalsService instead, specifically to avoid this module
 * needing to depend on any of those — see that service's own comment.
 *
 * Deliberately has NO NotificationsModule dependency: NotificationsModule
 * pulls in RealtimeModule, which itself depends on UsersModule — and
 * UsersModule depends on THIS module (UsersService.update is one of the
 * gated call sites), which would close a real circular-module graph
 * (confirmed at boot: "Nest cannot create the RealtimeModule instance").
 * So it only announces a new request through `onRequested`;
 * ManagerApprovalsService, outside this cycle, tells the admins.
 */
@Injectable()
export class PendingManagerActionsService {
  constructor(
    @Inject(PENDING_MANAGER_ACTION_REPOSITORY) private readonly actions: PendingManagerActionRepository,
  ) {}

  private requestedListener: ((action: PendingManagerActionRecord) => void) | null = null;

  /** Who to tell about a new request. One listener: ManagerApprovalsService. */
  onRequested(listener: (action: PendingManagerActionRecord) => void): void {
    this.requestedListener = listener;
  }

  async enqueue(params: CreatePendingManagerActionData) {
    const action = await this.actions.create(params);
    this.requestedListener?.(action);
    return action;
  }

  eraseUser(agencyId: string, userId: string) {
    return this.actions.eraseUser(agencyId, userId);
  }

  async findByIdScopedOrThrow(id: string, agencyId: string) {
    const action = await this.actions.findById(id);
    if (!action) throw new NotFoundAppException('MANAGER_ACTION_NOT_FOUND', 'This request was not found.');
    assertSameAgency(action.agency, agencyId, 'MANAGER_ACTION_NOT_IN_AGENCY');
    return action;
  }

  async listForAgency(agencyId: string, filters: ListPendingManagerActionFilters) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const { data, total } = await this.actions.listForAgency(agencyId, { ...filters, page, limit });
    return { data, total, page, limit };
  }

  /** What was approved could not be done, so it waits again. */
  reopen(id: string) {
    return this.actions.reopen(id);
  }

  /** Null when somebody else decided first. */
  async markDecided(
    id: string,
    status: 'approved' | 'rejected',
    decidedBy: string,
    decidedByName: string,
    rejectionReason: string | null = null,
  ) {
    return this.actions.decide(id, status, decidedBy, decidedByName, rejectionReason);
  }
}
