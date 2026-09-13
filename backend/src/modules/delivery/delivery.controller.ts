import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { AgenciesService } from '../agencies/agencies.service';
import { UpdateLocationDto } from './dto/update-location.dto';
import { ReturnEmptiesDto } from './dto/return-empties.dto';

// Cross-cutting delivery-agent concerns that don't fit neatly under
// /orders or /users — live location sharing and the "what should I deliver
// next" suggestion. Composes OrdersService/UsersService rather than owning
// its own persistence (location lives on User, orders live on Order — no
// new collections here).
@ApiTags('delivery')
@ApiBearerAuth()
@Controller('delivery')
export class DeliveryController {
  constructor(
    private readonly usersService: UsersService,
    private readonly ordersService: OrdersService,
    private readonly agenciesService: AgenciesService,
  ) {}

  @Patch('location')
  @Roles(Role.DELIVERY_AGENT)
  async updateLocation(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateLocationDto) {
    // Real (not just UI-hidden) gate — Live Tracking is a paid add-on, not a
    // base plan feature, so an agency without it can't have agents write
    // location updates at all, regardless of what the frontend shows.
    const hasLiveTracking = await this.agenciesService.hasFeature(user.agencyId as string, 'liveTracking');
    if (!hasLiveTracking) {
      throw new ConflictAppException(
        'LIVE_TRACKING_NOT_ON_PLAN',
        'Live tracking is not enabled for your agency. Ask your admin to add the Live Tracking add-on.',
      );
    }
    return this.usersService.updateOwnLocation(user.userId as string, dto);
  }

  @Patch('availability')
  @Roles(Role.DELIVERY_AGENT)
  setAvailability(@CurrentUser() user: AuthenticatedUser, @Body('isAvailable') isAvailable: boolean) {
    return this.usersService.setAvailability(user.userId as string, isAvailable);
  }

  @Get('nearby-orders')
  @Roles(Role.DELIVERY_AGENT)
  nearbyOrders(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.getNearbyOrders(user.agencyId as string, user.userId as string);
  }

  @Get('active-agents')
  @Roles(Role.ADMIN)
  activeAgents(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.listAgentsWithLocation(user.agencyId as string);
  }

  @Patch('return-empties')
  @Roles(Role.DELIVERY_AGENT)
  returnEmpties(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReturnEmptiesDto) {
    return this.ordersService.returnEmptiesToWarehouse(
      user.agencyId as string,
      user.userId as string,
      dto.warehouseId,
      dto.quantities,
    );
  }
}
