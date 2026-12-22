import { Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import {
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../common/exceptions/app.exception';
import { normalizeDateRange } from '../../../common/utils/date-range.util';
import { assertSameAgency } from '../../../common/utils/tenant.util';
import { ORDER_REPOSITORY, OrderRepository } from '../repositories/order.repository';

/** What customers think of a delivery. Read by owners and managers, never by the agent. */
@Injectable()
export class OrderRatingService {
  constructor(@Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository) {}

  /** Rating again replaces the earlier one. */
  async rate(agencyId: string, orderId: string, customerId: string, stars: number, note?: string) {
    const order = await this.orders.findById(orderId);
    if (!order) throw new NotFoundAppException('ORDER_NOT_FOUND', 'Order not found.');
    assertSameAgency(order.agency, agencyId, 'ORDER_NOT_IN_AGENCY');
    if (order.consumer.toString() !== customerId) {
      throw new ForbiddenAppException('NOT_YOUR_ORDER', 'This is not your order.');
    }
    if (order.status !== OrderStatus.DELIVERED && order.status !== OrderStatus.COMPLETED) {
      throw new ConflictAppException(
        'ORDER_NOT_YET_DELIVERED',
        'This order has not been fully delivered yet.',
      );
    }
    const rating = { stars, note: note?.trim() || null, ratedAt: new Date() };
    await this.orders.update(orderId, { rating });
    return rating;
  }

  listForAgent(agencyId: string, agentId: string, period: { from?: string; to?: string }) {
    return this.orders.summarizeRatings(agencyId, agentId, normalizeDateRange(period.from, period.to));
  }
}
