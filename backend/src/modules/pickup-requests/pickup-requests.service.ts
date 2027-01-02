import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../common/exceptions/app.exception';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { resolvePermissions } from '../users/permissions/personal-permissions';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { requestRef } from '../notifications/request-ref';
import { PickupRequestStatus } from './schemas/pickup-request.schema';
import { CreatePickupRequestDto } from './dto/create-pickup-request.dto';
import {
  CreatePickupRequestData,
  PICKUP_REQUEST_REPOSITORY,
  PickupRequestFilters,
  PickupRequestRecord,
  PickupRequestRepository,
} from './repositories/pickup-request.repository';

const describe = (quantities: Record<string, number>) =>
  Object.entries(quantities)
    .map(([type, qty]) => `${qty} × ${type}kg`)
    .join(', ');

@Injectable()
export class PickupRequestsService {
  constructor(
    @Inject(PICKUP_REQUEST_REPOSITORY) private readonly pickupRequests: PickupRequestRepository,
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
    private readonly ordersService: OrdersService,
    private readonly notificationsService: NotificationsService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  async create(agencyId: string, agentId: string, dto: CreatePickupRequestDto) {
    const customer = await this.usersService.findByIdScopedOrThrow(dto.customerId, agencyId);
    if (customer.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }
    const agent = await this.usersService.findByIdOrThrow(agentId);

    const snapshotQuantities: Record<string, number> = {};
    const held = (type: string) =>
      (customer.emptyInventory[type] ?? 0) + (customer.filledInventory[type] ?? 0);
    const requestedQuantities = this.cleanQuantities(dto.quantities, held);
    const cylinderTypes = dto.quantities ? Object.keys(requestedQuantities) : (dto.cylinderTypes ?? []);
    for (const type of cylinderTypes) snapshotQuantities[type] = held(type);

    const data = {
      agencyId,
      agentId,
      customerId: dto.customerId,
      cylinderTypes,
      snapshotQuantities,
      requestedQuantities,
      noPhone: dto.noPhone === true,
    };
    if (data.noPhone) return this.createWithoutPhone(data, agent);

    const request = await this.pickupRequests.create(data);
    await this.notificationsService.create({
      agencyId,
      recipientId: dto.customerId,
      type: NotificationType.PICKUP_REQUESTED,
      title: 'Cylinder pickup requested',
      message: `${agent.name} wants to pick up ${describe(requestedQuantities) || 'your empty cylinders'}. Approve to confirm.`,
      relatedCustomerId: dto.customerId,
      requestRef: requestRef('pickup', request._id),
    });
    return request;
  }

  /** The customer can't approve, so pickupWithoutPhoneMode says who does: nobody, the office, or the agent alone. */
  private async createWithoutPhone(
    data: CreatePickupRequestData,
    agent: Awaited<ReturnType<UsersService['findByIdOrThrow']>>,
  ) {
    const { agencyId, agentId, customerId } = data;
    if (Object.keys(data.requestedQuantities).length === 0) {
      throw new ConflictAppException('INVALID_CYLINDER_QUANTITY', 'Enter how many cylinders to collect.');
    }
    const agency = await this.agenciesService.findByIdOrThrow(agencyId);
    const { pickupWithoutPhoneMode: mode } = resolvePermissions(agency.config, agent);
    if (mode === 'off') {
      throw new ForbiddenAppException(
        'PICKUP_WITHOUT_PHONE_OFF',
        'Your agency wants the customer to approve this in their app.',
      );
    }
    if (mode === 'allowed') {
      const approved = await this.unitOfWork.runInTransaction(async (ctx) =>
        this.collect(await this.pickupRequests.create(data, ctx), data.requestedQuantities, agentId, ctx),
      );
      await this.tellCustomer(approved);
      return approved;
    }

    const request = await this.pickupRequests.create(data);
    const admins = await this.usersService.listByAgency(agencyId, Role.ADMIN);
    for (const admin of admins) {
      await this.notificationsService.create({
        agencyId,
        recipientId: admin._id,
        type: NotificationType.PICKUP_REQUESTED,
        title: 'Empties to approve',
        message: `${agent.name} wants to collect ${describe(data.requestedQuantities)}. The customer has no phone.`,
        relatedCustomerId: customerId,
        requestRef: requestRef('pickup', request._id),
      });
    }
    return request;
  }

  private cleanQuantities(quantities: Record<string, number> | undefined, held: (type: string) => number) {
    if (!quantities) return {};
    const wanted = Object.entries(quantities).filter(([, qty]) => qty !== 0);
    if (wanted.length === 0 || wanted.some(([, qty]) => !Number.isInteger(qty) || qty < 0)) {
      throw new ConflictAppException('INVALID_CYLINDER_QUANTITY', 'Enter how many cylinders to collect.');
    }
    if (wanted.some(([type, qty]) => qty > held(type))) {
      throw new ConflictAppException(
        'PICKUP_EXCEEDS_HELD',
        'The customer does not have that many cylinders on record.',
      );
    }
    return Object.fromEntries(wanted);
  }

  private alreadyAnswered() {
    return new ConflictAppException(
      'PICKUP_REQUEST_ALREADY_RESOLVED',
      'This request has already been responded to.',
    );
  }

  listForAgent(agencyId: string, agentId: string, filters: PickupRequestFilters = {}) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    return this.pickupRequests
      .listForAgent(agencyId, agentId, filters)
      .then(({ data, total }) => ({ data, total, page, limit }));
  }

  listForCustomer(agencyId: string, customerId: string, filters: PickupRequestFilters = {}) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    return this.pickupRequests
      .listForCustomer(agencyId, customerId, filters)
      .then(({ data, total }) => ({ data, total, page, limit }));
  }

  /** Requests the office answers because the customer has no phone. */
  async listForOffice(user: AuthenticatedUser, limit = 100) {
    if (!(await this.mayAnswerForCustomer(user))) return [];
    return this.pickupRequests.listForOffice(user.agencyId as string, limit);
  }

  // A manager whose own completions wait for the owner can't say yes for a customer either.
  private async mayAnswerForCustomer(user: AuthenticatedUser): Promise<boolean> {
    const permission = ManagerPermissionKey.COMPLETE_DELIVERY;
    return (
      (await this.usersService.hasManagerPermission(user, permission)) &&
      !(await this.usersService.managerActionRequiresApproval(user, permission))
    );
  }

  /** The owner or a manager answers for a customer without a phone. */
  async answerForCustomer(
    user: AuthenticatedUser,
    requestId: string,
    approve: boolean,
    collectedQuantities?: Record<string, number>,
  ) {
    if (!(await this.mayAnswerForCustomer(user))) {
      throw new ForbiddenAppException('MANAGER_PERMISSION_DENIED', 'You do not have permission to do this.');
    }
    const request = await this.findPendingOrThrow(user.agencyId as string, requestId);
    if (!request.noPhone) {
      throw new ConflictAppException(
        'PICKUP_FOR_CUSTOMER_TO_ANSWER',
        'Only the customer can answer this request.',
      );
    }
    const answered = await this.answer(request, user.userId as string, approve, collectedQuantities);
    if (approve) await this.tellCustomer(answered);
    return answered;
  }

  private async findPendingOrThrow(agencyId: string, requestId: string) {
    const request = await this.pickupRequests.findById(requestId);
    if (!request) throw new NotFoundAppException('PICKUP_REQUEST_NOT_FOUND', 'Pickup request not found.');
    assertSameAgency(request.agency, agencyId, 'PICKUP_REQUEST_NOT_IN_AGENCY');
    if (request.status !== PickupRequestStatus.PENDING) throw this.alreadyAnswered();
    return request;
  }

  // They may still have the app on another phone, or look later.
  private async tellCustomer(request: PickupRequestRecord) {
    const collected = describe(request.collectedQuantities);
    if (!collected) return;
    await this.notificationsService.create({
      agencyId: request.agency.toString(),
      recipientId: request.customer.toString(),
      type: NotificationType.PICKUP_APPROVED,
      title: 'Empty cylinders collected',
      message: `${collected} collected from you. Call your agency if this is wrong.`,
      relatedCustomerId: request.customer.toString(),
    });
  }

  async respond(
    agencyId: string,
    requestId: string,
    customerId: string,
    approve: boolean,
    collectedQuantities?: Record<string, number>,
  ) {
    const request = await this.findPendingOrThrow(agencyId, requestId);
    if (request.customer.toString() !== customerId) {
      throw new ForbiddenAppException(
        'NOT_YOUR_PICKUP_REQUEST',
        'This pickup request is not addressed to you.',
      );
    }
    return this.answer(request, customerId, approve, collectedQuantities);
  }

  private async answer(
    request: PickupRequestRecord,
    answeredBy: string,
    approve: boolean,
    collectedQuantities?: Record<string, number>,
  ) {
    const who = answeredBy === request.customer.toString() ? 'The customer' : 'Your agency';
    const tellAgent = (type: NotificationType, title: string, message: string) =>
      this.notificationsService.create({
        agencyId: request.agency.toString(),
        recipientId: request.agent.toString(),
        type,
        title,
        message,
        relatedCustomerId: request.customer.toString(),
      });

    if (!approve) {
      const rejected = await this.pickupRequests.resolve(request._id, {
        status: PickupRequestStatus.REJECTED,
        respondedAt: new Date(),
        answeredBy,
      });
      if (!rejected) throw this.alreadyAnswered();
      await tellAgent(
        NotificationType.PICKUP_REJECTED,
        'Pickup request declined',
        `${who} declined your cylinder pickup request.`,
      );
      return rejected;
    }

    const asked = request.requestedQuantities ?? {};
    // Never more than the agent asked for. Older requests name no number.
    const confirmed =
      Object.keys(asked).length === 0
        ? collectedQuantities
        : Object.fromEntries(
            Object.entries(asked).map(([type, qty]) => [
              type,
              Math.min(collectedQuantities?.[type] ?? qty, qty),
            ]),
          );
    const approved = await this.unitOfWork.runInTransaction((ctx) =>
      this.collect(request, confirmed, answeredBy, ctx),
    );

    const collectedSummary = describe(approved.collectedQuantities);
    await tellAgent(
      NotificationType.PICKUP_APPROVED,
      'Pickup approved',
      collectedSummary
        ? `${who} approved your pickup request — collected ${collectedSummary}.`
        : `${who} approved your pickup request, but the customer had nothing left to collect.`,
    );
    return approved;
  }

  /** Moves the cylinders and closes the request together, so that a second tap can't move them again. */
  private async collect(
    request: PickupRequestRecord,
    quantities: Record<string, number> | undefined,
    answeredBy: string,
    ctx: TransactionContext,
  ): Promise<PickupRequestRecord> {
    const collectedQuantities = await this.ordersService.collectEmptiesFromCustomer(
      request.agency.toString(),
      request.agent.toString(),
      request.customer.toString(),
      request.cylinderTypes,
      quantities,
      answeredBy,
      ctx,
    );
    const approved = await this.pickupRequests.resolve(
      request._id,
      { status: PickupRequestStatus.APPROVED, respondedAt: new Date(), answeredBy, collectedQuantities },
      ctx,
    );
    if (!approved) throw this.alreadyAnswered();
    return approved;
  }
}
