import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../common/exceptions/app.exception';
import { assertSameAgency } from '../../../common/utils/tenant.util';
import { UsersService } from '../../users/users.service';
import { ORDER_EVENT_REPOSITORY, OrderEventRepository } from '../repositories/order-event.repository';
import { ORDER_REPOSITORY, OrderRepository } from '../repositories/order.repository';
import { OrderEventType } from '../schemas/order-event.schema';

/** After this, the agent has probably left the customer's door. */
const AFTER_DELIVERY_MS = 30 * 60_000;

/** The agent saves the place of a customer who has none, while standing there. */
@Injectable()
export class DoorLocationService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(ORDER_EVENT_REPOSITORY) private readonly orderEvents: OrderEventRepository,
    private readonly users: UsersService,
  ) {}

  async save(agencyId: string, orderId: string, agentId: string, { lat, lng }: { lat: number; lng: number }) {
    const order = await this.orders.findById(orderId);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    if (order.deliveryAgent?.toString() !== agentId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    if (!(await this.isAtTheDoor(agencyId, orderId, order.status))) {
      throw new ConflictAppException(
        'NOT_AT_CUSTOMER',
        'You can save the place only while you deliver there. Ask your agency to add it.',
      );
    }
    const customer = await this.users.findByIdScopedOrThrow(order.consumer.toString(), agencyId);
    // Only the first time: an agent never moves a place that someone already set.
    if (customer.location) {
      throw new ConflictAppException(
        'CUSTOMER_LOCATION_EXISTS',
        'This customer already has a saved location. Ask your agency to change it.',
      );
    }
    await this.users.setOwnDestination(customer._id, { lat, lng });
    // Who and when, but not where: the place is encrypted on the customer only.
    await this.orderEvents.create({
      agencyId,
      orderId,
      type: OrderEventType.LOCATION_SAVED,
      actorId: agentId,
    });
    return { saved: true };
  }

  private async isAtTheDoor(agencyId: string, orderId: string, status: OrderStatus): Promise<boolean> {
    if (status === OrderStatus.IN_TRANSIT || status === OrderStatus.PARTIAL_DELIVERY) return true;
    if (status !== OrderStatus.DELIVERED) return false;
    const events = await this.orderEvents.listForOrder(agencyId, orderId);
    return events.some(
      ({ type, createdAt }) =>
        type === OrderEventType.DELIVERED &&
        !!createdAt &&
        Date.now() - createdAt.getTime() < AFTER_DELIVERY_MS,
    );
  }
}
