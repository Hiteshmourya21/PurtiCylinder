import { Inject, Injectable } from '@nestjs/common';
import { ConflictAppException } from '../../../common/exceptions/app.exception';
import { UsersService } from '../../users/users.service';
import { ORDER_EVENT_REPOSITORY, OrderEventRepository } from '../repositories/order-event.repository';
import { OrderEventType } from '../schemas/order-event.schema';
import { AtTheDoorService } from './at-the-door.service';

/** The agent saves the place of a customer who has none, while standing there. */
@Injectable()
export class DoorLocationService {
  constructor(
    private readonly atTheDoor: AtTheDoorService,
    @Inject(ORDER_EVENT_REPOSITORY) private readonly orderEvents: OrderEventRepository,
    private readonly users: UsersService,
  ) {}

  async save(agencyId: string, orderId: string, agentId: string, { lat, lng }: { lat: number; lng: number }) {
    const { customerId, isAtTheDoor } = await this.atTheDoor.check(agencyId, orderId, agentId);
    if (!isAtTheDoor) {
      throw new ConflictAppException(
        'NOT_AT_CUSTOMER',
        'You can save the place only while you deliver there. Ask your agency to add it.',
      );
    }
    const customer = await this.users.findByIdScopedOrThrow(customerId, agencyId);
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
}
