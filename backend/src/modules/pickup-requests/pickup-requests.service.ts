import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConflictAppException, ForbiddenAppException, NotFoundAppException } from '../../common/exceptions/app.exception';
import { assertSameAgency } from '../../common/utils/tenant.util';
import { Role } from '../../common/enums/role.enum';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { PickupRequest, PickupRequestDocument, PickupRequestStatus } from './schemas/pickup-request.schema';
import { CreatePickupRequestDto } from './dto/create-pickup-request.dto';

export interface PickupRequestFilters {
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class PickupRequestsService {
  constructor(
    @InjectModel(PickupRequest.name) private readonly model: Model<PickupRequestDocument>,
    private readonly usersService: UsersService,
    private readonly ordersService: OrdersService,
    private readonly notificationsService: NotificationsService,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(agencyId: string, agentId: string, dto: CreatePickupRequestDto) {
    const customer = await this.usersService.findByIdScopedOrThrow(dto.customerId, agencyId);
    if (customer.role !== Role.CONSUMER) {
      throw new ConflictAppException('NOT_A_CUSTOMER', 'This user is not a customer.');
    }
    const agent = await this.usersService.findByIdOrThrow(agentId);

    const snapshotQuantities: Record<string, number> = {};
    for (const type of dto.cylinderTypes) {
      snapshotQuantities[type] = (customer.emptyInventory[type] ?? 0) + (customer.filledInventory[type] ?? 0);
    }

    const _id = await this.idGenerator.generateId(ENTITY_CODES.PICKUP_REQUEST, agencyId);
    const request = await this.model.create({
      _id,
      agency: agencyId,
      agent: agentId,
      customer: dto.customerId,
      cylinderTypes: dto.cylinderTypes,
      snapshotQuantities,
    });

    await this.notificationsService.create({
      agencyId,
      recipientId: dto.customerId,
      type: NotificationType.PICKUP_REQUESTED,
      title: 'Cylinder pickup requested',
      message: `${agent.name} wants to pick up your empty cylinders. Approve to confirm.`,
      relatedCustomerId: dto.customerId,
    });

    return request;
  }

  private buildFilter(base: Record<string, unknown>, filters: PickupRequestFilters) {
    const filter = { ...base };
    if (filters.status) filter.status = filters.status;
    return filter;
  }

  async listForAgent(agencyId: string, agentId: string, filters: PickupRequestFilters = {}) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const filter = this.buildFilter({ agency: agencyId, agent: agentId }, filters);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('customer', 'name phone address')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  async listForCustomer(agencyId: string, customerId: string, filters: PickupRequestFilters = {}) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 20, 100);
    const filter = this.buildFilter({ agency: agencyId, customer: customerId }, filters);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('agent', 'name phone')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total, page, limit };
  }

  async respond(agencyId: string, requestId: string, customerId: string, approve: boolean) {
    const request = await this.model.findById(requestId);
    if (!request) throw new NotFoundAppException('PICKUP_REQUEST_NOT_FOUND', 'Pickup request not found.');
    assertSameAgency(request.agency, agencyId, 'PICKUP_REQUEST_NOT_IN_AGENCY');
    if (request.customer.toString() !== customerId) {
      throw new ForbiddenAppException('NOT_YOUR_PICKUP_REQUEST', 'This pickup request is not addressed to you.');
    }
    if (request.status !== PickupRequestStatus.PENDING) {
      throw new ConflictAppException('PICKUP_REQUEST_ALREADY_RESOLVED', 'This request has already been responded to.');
    }

    if (!approve) {
      request.status = PickupRequestStatus.REJECTED;
      request.respondedAt = new Date();
      await request.save();
      await this.notificationsService.create({
        agencyId,
        recipientId: request.agent.toString(),
        type: NotificationType.PICKUP_REJECTED,
        title: 'Pickup request declined',
        message: 'The customer declined your cylinder pickup request.',
        relatedCustomerId: customerId,
      });
      return request;
    }

    const collected = await this.ordersService.collectEmptiesFromCustomer(
      agencyId,
      request.agent.toString(),
      customerId,
      request.cylinderTypes,
    );
    request.status = PickupRequestStatus.APPROVED;
    request.respondedAt = new Date();
    request.collectedQuantities = collected;
    await request.save();

    const collectedSummary = Object.entries(collected)
      .map(([type, qty]) => `${qty} × ${type}kg`)
      .join(', ');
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

    return request;
  }
}
