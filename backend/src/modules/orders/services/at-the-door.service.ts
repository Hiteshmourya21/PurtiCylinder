import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import { ForbiddenAppException, NotFoundAppException } from '../../../common/exceptions/app.exception';
import { assertSameAgency } from '../../../common/utils/tenant.util';
import { ORDER_EVENT_REPOSITORY, OrderEventRepository } from '../repositories/order-event.repository';
import { ORDER_REPOSITORY, OrderRepository } from '../repositories/order.repository';
import { OrderEventType } from '../schemas/order-event.schema';

/** After this, the agent has probably left the customer's door. */
const AFTER_DELIVERY_MS = 30 * 60_000;

/** For what an agent may do only at the customer's door: save the place, add a photo. */
@Injectable()
export class AtTheDoorService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(ORDER_EVENT_REPOSITORY) private readonly orderEvents: OrderEventRepository,
  ) {}

  /** The agent's own order, and whether they are probably at the door now. */
  async check(agencyId: string, orderId: string, agentId: string) {
    const order = await this.orders.findById(orderId);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    if (order.deliveryAgent?.toString() !== agentId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    return {
      customerId: order.consumer.toString(),
      isAtTheDoor: await this.isAtTheDoor(agencyId, orderId, order.status),
    };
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
