import { Inject, Injectable } from '@nestjs/common';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../common/exceptions/app.exception';
import { UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { requestRef } from '../notifications/request-ref';
import { PickupRequestStatus } from './schemas/pickup-request.schema';
import { CreatePickupRequestDto } from './dto/create-pickup-request.dto';
import {
  PICKUP_REQUEST_REPOSITORY,
  PickupRequestFilters,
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

    const request = await this.pickupRequests.create({
      agencyId,
      agentId,
      customerId: dto.customerId,
      cylinderTypes,
      snapshotQuantities,
      requestedQuantities,
    });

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

  async respond(
    agencyId: string,
    requestId: string,
    customerId: string,
    approve: boolean,
    collectedQuantities?: Record<string, number>,
  ) {
    const request = await this.pickupRequests.findById(requestId);
    if (!request) throw new NotFoundAppException('PICKUP_REQUEST_NOT_FOUND', 'Pickup request not found.');
    assertSameAgency(request.agency, agencyId, 'PICKUP_REQUEST_NOT_IN_AGENCY');
    if (request.customer.toString() !== customerId) {
      throw new ForbiddenAppException(
        'NOT_YOUR_PICKUP_REQUEST',
        'This pickup request is not addressed to you.',
      );
    }
    if (request.status !== PickupRequestStatus.PENDING) {
      throw this.alreadyAnswered();
    }

    if (!approve) {
      const rejected = await this.pickupRequests.resolve(requestId, {
        status: PickupRequestStatus.REJECTED,
        respondedAt: new Date(),
      });
      if (!rejected) throw this.alreadyAnswered();
      await this.notificationsService.create({
        agencyId,
        recipientId: request.agent.toString(),
        type: NotificationType.PICKUP_REJECTED,
        title: 'Pickup request declined',
        message: 'The customer declined your cylinder pickup request.',
        relatedCustomerId: customerId,
      });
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
    // Together, so that a second tap can't move the cylinders again.
    const { approved, collected } = await this.unitOfWork.runInTransaction(async (ctx) => {
      const collected = await this.ordersService.collectEmptiesFromCustomer(
        agencyId,
        request.agent.toString(),
        customerId,
        request.cylinderTypes,
        confirmed,
        ctx,
      );
      const approved = await this.pickupRequests.resolve(
        requestId,
        { status: PickupRequestStatus.APPROVED, respondedAt: new Date(), collectedQuantities: collected },
        ctx,
      );
      if (!approved) throw this.alreadyAnswered();
      return { approved, collected };
    });

    const collectedSummary = describe(collected);
    await this.notificationsService.create({
      agencyId,
      recipientId: request.agent.toString(),
      type: NotificationType.PICKUP_APPROVED,
      title: 'Pickup approved',
      message: collectedSummary
        ? `The customer approved your pickup request — collected ${collectedSummary}.`
        : 'The customer approved your pickup request, but had nothing left to collect.',
      relatedCustomerId: customerId,
    });

    return approved;
  }
}
