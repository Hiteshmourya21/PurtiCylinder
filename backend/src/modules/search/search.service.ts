import { Injectable } from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { OrdersService } from '../orders/orders.service';
import { UsersService } from '../users/users.service';

const PER_GROUP = 5;

/**
 * One box over orders, customers and agents. The rules are the same as on the
 * list pages: part of a name, or a whole phone number, email or order number.
 */
@Injectable()
export class SearchService {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly usersService: UsersService,
  ) {}

  async search(agencyId: string, user: AuthenticatedUser, term: string) {
    const page = { search: term, page: 1, limit: PER_GROUP };
    const [orders, customers, agents] = await Promise.all([
      this.ordersService.listForUser(agencyId, user, page),
      this.usersService.searchByAgency(agencyId, Role.CONSUMER, page),
      this.usersService.searchByAgency(agencyId, Role.DELIVERY_AGENT, page),
    ]);

    // Only what a result line shows. Never a whole user record.
    const person = (row: { _id: string; name: string; phone?: string }) => ({
      _id: row._id,
      name: row.name,
      phone: row.phone ?? null,
    });
    return {
      orders: orders.data.map((order) => ({
        _id: order._id,
        status: order.status,
        customerName: typeof order.consumer === 'string' ? null : order.consumer.name,
        quantity: order.originQuantity,
        totalAmount: order.totalAmount,
        createdAt: (order as { createdAt?: Date }).createdAt ?? null,
      })),
      customers: customers.data.map(person),
      agents: agents.data.map(person),
    };
  }
}
