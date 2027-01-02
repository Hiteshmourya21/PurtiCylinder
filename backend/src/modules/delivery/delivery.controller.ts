import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { UsersService } from '../users/users.service';
import { OrdersService } from '../orders/orders.service';
import { DispatchBoardService } from '../orders/services/dispatch-board.service';
import { AgenciesService } from '../agencies/agencies.service';
import { UpdateLocationDto } from './dto/update-location.dto';
import { ReturnEmptiesDto } from './dto/return-empties.dto';
import { FilledStockDto } from './dto/filled-stock.dto';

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
    private readonly dispatchBoard: DispatchBoardService,
  ) {}

  @Patch('location')
  @Roles(Role.DELIVERY_AGENT)
  async updateLocation(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateLocationDto) {
    // Real (not just UI-hidden) gate — location writes are a paid-add-on
    // capability, not a base plan feature. Either Live Tracking OR Delivery
    // Pro unlocks it (Delivery Pro's assisted-assignment/nearest-drop
    // features depend on this same write path, even for an agency that
    // never bought the standalone live-map add-on).
    const [hasLiveTracking, hasDeliveryPro] = await Promise.all([
      this.agenciesService.hasFeature(user.agencyId as string, 'liveTracking'),
      this.agenciesService.hasFeature(user.agencyId as string, 'deliveryPro'),
    ]);
    if (!hasLiveTracking && !hasDeliveryPro) {
      throw new ConflictAppException(
        'LIVE_TRACKING_NOT_ON_PLAN',
        'Live tracking is not enabled for your agency. Ask your admin to add the Live Tracking or Delivery Pro add-on.',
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

  // Delivery Pro's "nearest drop" — the agent's OWN active deliveries
  // (already assigned to them), sorted by distance from their current
  // location, distinct from nearby-orders above (unassigned, pull-based).
  @Get('active-by-proximity')
  @Roles(Role.DELIVERY_AGENT)
  activeByProximity(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.getActiveOrdersByProximity(user.agencyId as string, user.userId as string);
  }

  @Get('active-agents')
  @Roles(Role.ADMIN)
  activeAgents(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.listAgentsWithLocation(user.agencyId as string);
  }

  @Get('dispatch-board')
  @Roles(Role.ADMIN, Role.MANAGER)
  board(@CurrentUser() user: AuthenticatedUser) {
    return this.dispatchBoard.getBoard(user.agencyId as string, user);
  }

  @Patch('load-spare')
  @Roles(Role.DELIVERY_AGENT)
  loadSpare(@CurrentUser() user: AuthenticatedUser, @Body() dto: FilledStockDto) {
    return this.ordersService.loadSpare(
      user.agencyId as string,
      user.userId as string,
      dto.warehouseId,
      dto.quantities,
    );
  }

  @Patch('return-filled')
  @Roles(Role.DELIVERY_AGENT)
  returnFilled(@CurrentUser() user: AuthenticatedUser, @Body() dto: FilledStockDto) {
    return this.ordersService.returnFilledToWarehouse(
      user.agencyId as string,
      user.userId as string,
      dto.warehouseId,
      dto.quantities,
    );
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
