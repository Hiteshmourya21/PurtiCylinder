import { Inject, Injectable } from '@nestjs/common';
import { ManagerPermissionKey } from '../../../common/enums/manager-permission.enum';
import { OrderStatus } from '../../../common/enums/order-status.enum';
import { Role } from '../../../common/enums/role.enum';
import { ConflictAppException } from '../../../common/exceptions/app.exception';
import { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../../agencies/agencies.service';
import { AttendanceService } from '../../attendance/attendance.service';
import { UsersService } from '../../users/users.service';
import { ORDER_REPOSITORY, OrderRepository, OrderWithRelations } from '../repositories/order.repository';

const MAX_WAITING = 100;

/** Waiting orders beside each agent's stops and truck, in one request instead of one per agent. */
@Injectable()
export class DispatchBoardService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
    private readonly attendanceService: AttendanceService,
  ) {}

  async getBoard(agencyId: string, user: AuthenticatedUser) {
    if (!(await this.agenciesService.hasFeature(agencyId, 'deliveryPro'))) {
      throw new ConflictAppException(
        'DELIVERY_PRO_NOT_ON_PLAN',
        'Delivery Pro is not enabled for your agency. Ask your admin to add the Delivery Pro add-on.',
      );
    }
    await this.usersService.assertManagerAllowed(user, ManagerPermissionKey.ASSIGN_ORDER);

    const [agents, waiting, tracksAttendance] = await Promise.all([
      this.usersService.listByAgency(agencyId, Role.DELIVERY_AGENT),
      this.orders.list(
        { agency: agencyId, status: OrderStatus.PENDING, deliveryAgent: null },
        { page: 1, limit: MAX_WAITING },
      ),
      this.agenciesService.hasFeature(agencyId, 'managingPro'),
    ]);
    const active = agents.filter((agent) => agent.isActive);
    const ids = active.map((agent) => agent._id);
    const [stops, clockedIn] = await Promise.all([
      this.orders.listActiveForAgents(agencyId, ids),
      // null: attendance isn't tracked on this plan, which is not the same as absent.
      Promise.all(
        active.map(async (agent) =>
          tracksAttendance ? (await this.attendanceService.getStatus(agencyId, agent._id)).clockedIn : null,
        ),
      ),
    ]);

    return {
      waiting: waiting.data.map(withoutOtp),
      waitingTotal: waiting.total,
      lanes: active.map((agent, index) => {
        const own = stops.filter((order) => String(order.deliveryAgent) === agent._id).map(withoutOtp);
        return {
          agent: { _id: agent._id, name: agent.name, phone: agent.phone },
          isAvailable: agent.isAvailable !== false,
          clockedIn: clockedIn[index],
          filledInventory: agent.filledInventory ?? {},
          // Still to hand over on every stop, to compare with what is on the truck.
          needed: sumQuantities(own),
          stops: own,
        };
      }),
    };
  }
}

// The board never needs the customer's code, whoever is looking.
function withoutOtp(order: OrderWithRelations) {
  const { deliveryOtp: _otp, ...rest } = order;
  return rest;
}

function sumQuantities(orders: { quantity: Record<string, number>; restNotNeeded?: boolean }[]) {
  const total: Record<string, number> = {};
  for (const order of orders) {
    if (order.restNotNeeded) continue;
    for (const [type, qty] of Object.entries(order.quantity ?? {})) {
      if (qty > 0) total[type] = (total[type] ?? 0) + qty;
    }
  }
  return total;
}
