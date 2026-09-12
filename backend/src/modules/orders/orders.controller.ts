import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { OrdersService } from './orders.service';
import { PlaceOrderDto } from './dto/place-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.listForUser(user.agencyId as string, user);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.findByIdScopedOrThrow(id, user.agencyId as string);
  }

  @Post()
  @Roles(Role.CONSUMER, Role.ADMIN)
  place(@CurrentUser() user: AuthenticatedUser, @Body() dto: PlaceOrderDto) {
    // Admins place orders on behalf of a customer (e.g. a phone-in order);
    // consumers can only ever place their own.
    const consumerId = user.role === Role.ADMIN ? dto.consumerId : (user.userId as string);
    if (!consumerId) {
      throw new ConflictAppException(
        'CONSUMER_ID_REQUIRED',
        'consumerId is required when placing an order as admin.',
      );
    }
    return this.ordersService.placeOrder(user.agencyId as string, consumerId, dto);
  }

  @Patch(':id/assign')
  @Roles(Role.ADMIN)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('deliveryAgentId') agentId: string,
  ) {
    return this.ordersService.assignDeliveryAgent(user.agencyId as string, id, agentId);
  }

  @Patch(':id/pickup')
  @Roles(Role.DELIVERY_AGENT)
  pickup(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.markPickedUp(user.agencyId as string, id, user.userId as string);
  }

  @Patch(':id/in-transit')
  @Roles(Role.DELIVERY_AGENT)
  inTransit(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.markInTransit(user.agencyId as string, id, user.userId as string);
  }

  @Patch(':id/deliver')
  @Roles(Role.DELIVERY_AGENT)
  deliver(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DeliverOrderDto) {
    return this.ordersService.deliver(user.agencyId as string, id, user.userId as string, dto);
  }

  @Patch(':id/cancel')
  @Roles(Role.ADMIN)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.cancel(user.agencyId as string, id);
  }
}
