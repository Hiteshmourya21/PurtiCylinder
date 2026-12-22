import { Inject, Injectable } from '@nestjs/common';
import { UsersService } from '../../users/users.service';
import { estimateRefill } from '../lib/refill-due';
import {
  CYLINDER_TRANSACTION_REPOSITORY,
  CylinderTransactionRepository,
} from '../repositories/cylinder-transaction.repository';
import { ORDER_REPOSITORY, OrderRepository } from '../repositories/order.repository';

/** Long enough for five refills of a customer who orders every two to three months. */
const LOOK_BACK_DAYS = 400;
const MAX_SHOWN = 50;

/** Customers who usually order around now and haven't yet, the latest first. */
@Injectable()
export class RefillDueService {
  constructor(
    @Inject(CYLINDER_TRANSACTION_REPOSITORY) private readonly movements: CylinderTransactionRepository,
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    private readonly usersService: UsersService,
  ) {}

  async list(agencyId: string, limit = MAX_SHOWN, now = new Date()) {
    const since = new Date(now.getTime() - LOOK_BACK_DAYS * 86_400_000);
    const [deliveries, waiting] = await Promise.all([
      this.movements.listDeliveryDates(agencyId, since),
      this.orders.listCustomersWaiting(agencyId),
    ]);
    // Someone whose cylinder is already on its way doesn't need a reminder.
    const alreadyOrdered = new Set(waiting);
    const due = deliveries.flatMap(({ customerId, dates }) => {
      const estimate = alreadyOrdered.has(customerId) ? null : estimateRefill(dates, now);
      return estimate ? [{ customerId, ...estimate }] : [];
    });

    const customers = await this.usersService.listActiveCustomersByIds(
      agencyId,
      due.map((row) => row.customerId),
    );
    const byId = new Map(customers.map((customer) => [customer._id, customer]));
    const data = due
      .flatMap(({ customerId, ...estimate }) => {
        const customer = byId.get(customerId);
        return customer
          ? [{ customer: { _id: customer._id, name: customer.name, phone: customer.phone }, ...estimate }]
          : [];
      })
      .sort((a, b) => b.daysLate - a.daysLate);
    return { data: data.slice(0, Math.min(Math.max(limit, 1), MAX_SHOWN)), total: data.length };
  }
}
