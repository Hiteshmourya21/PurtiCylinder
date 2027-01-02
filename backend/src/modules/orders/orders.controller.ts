import { Body, Controller, Get, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { LimitDeliveryOtp } from '../../common/throttling/limits';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { toCsv } from '../../common/utils/csv.util';
import { OrdersService } from './orders.service';
import { OrderRatingService } from './services/order-rating.service';
import { DoorLocationService } from './services/door-location.service';
import { UpdateLocationDto } from '../delivery/dto/update-location.dto';
import { RateOrderDto } from './dto/rate-order.dto';
import { RefillDueService } from './services/refill-due.service';
import { AgenciesService } from '../agencies/agencies.service';
import { PlaceOrderDto } from './dto/place-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';
import { ConfirmSlotDto } from './dto/confirm-slot.dto';
import { CancelOrderDto } from './dto/cancel-order.dto';
import { DecideExtraLoadDto, RequestExtraLoadDto } from './dto/extra-load.dto';
import { CustomerCancelDto } from './dto/customer-cancel.dto';
import { ReportFailedVisitDto } from './dto/failed-visit.dto';
import { LoadMoreDto, LoadTruckDto, PickupOrderDto } from './dto/pickup-order.dto';
import { CompleteByAgentDto, CompletePartialDto } from './dto/complete-partial.dto';
import { CompleteOrderDto } from './dto/settle-order.dto';
import { AgentCashService } from './services/agent-cash.service';
import { TaxInvoiceService } from './services/tax-invoice.service';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly taxInvoiceService: TaxInvoiceService,
    private readonly ordersService: OrdersService,
    private readonly agenciesService: AgenciesService,
    private readonly refillDueService: RefillDueService,
    private readonly orderRatingService: OrderRatingService,
    private readonly doorLocation: DoorLocationService,
    private readonly agentCash: AgentCashService,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('deliveryAgent') deliveryAgent?: string,
    @Query('consumer') consumer?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('needsSlotConfirmation') needsSlotConfirmation?: string,
    @Query('restNotNeeded') restNotNeeded?: string,
    @Query('extraLoadPending') extraLoadPending?: string,
    @Query('visitFailed') visitFailed?: string,
  ) {
    return this.ordersService.listForUser(user.agencyId as string, user, {
      status,
      paymentStatus,
      deliveryAgent,
      consumer,
      from,
      to,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      needsSlotConfirmation: needsSlotConfirmation === 'true',
      restNotNeeded: restNotNeeded === 'true',
      extraLoadPending: extraLoadPending === 'true',
      visitFailed: visitFailed === 'true',
    });
  }

  @Get('export')
  @Roles(Role.ADMIN)
  async export(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
    @Query('deliveryAgent') deliveryAgent?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    await this.assertAnalyticsExportEnabled(user.agencyId as string);
    const { data } = await this.ordersService.listForUser(user.agencyId as string, user, {
      status,
      paymentStatus,
      deliveryAgent,
      from,
      to,
      limit: 5000,
    });
    const rows = data.map((o: any) => ({
      'Order ID': o._id,
      Date: o.createdAt,
      Customer: o.consumer?.name ?? '',
      Phone: o.consumer?.phone ?? '',
      'Delivery Agent': o.deliveryAgent?.name ?? '',
      Quantity: JSON.stringify(o.originQuantity ?? {}),
      'Total Amount': o.totalAmount,
      'Amount Collected': o.amountCollected,
      'Amount Remaining': o.amountRemaining,
      Status: o.status,
      'Payment Status': o.paymentStatus,
    }));
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    res.send(csv);
  }

  // Registered before ':id' so "payments"/"agent" are never swallowed as an order id.
  @Get('payments')
  @Roles(Role.ADMIN)
  listPayments(
    @CurrentUser() user: AuthenticatedUser,
    @Query('customerId') customerId?: string,
    @Query('method') method?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('verified') verified?: 'verified' | 'unverified' | 'all',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ordersService.listPayments(user.agencyId as string, {
      customerId,
      method,
      from,
      to,
      verified,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('payments/export')
  @Roles(Role.ADMIN)
  async exportPayments(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('customerId') customerId?: string,
    @Query('method') method?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('verified') verified?: 'verified' | 'unverified' | 'all',
  ) {
    await this.assertAnalyticsExportEnabled(user.agencyId as string);
    const { data } = await this.ordersService.listPayments(user.agencyId as string, {
      customerId,
      method,
      from,
      to,
      verified,
      limit: 5000,
    });
    const rows = data.map((p: any) => ({
      Date: p.collectedAt,
      Customer: p.consumer?.name ?? '',
      Phone: p.consumer?.phone ?? '',
      Method: p.method,
      Amount: p.amount,
      Status: p.verified ? 'Verified' : 'Pending verification',
      'Receipt #': p.receiptNumber ?? '',
      'Collected By': p.deliveryAgent?.name ?? '',
    }));
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="payments.csv"');
    res.send(csv);
  }

  @Get('agent/:agentId/activity')
  @Roles(Role.ADMIN, Role.MANAGER)
  agentActivity(
    @CurrentUser() user: AuthenticatedUser,
    @Param('agentId') agentId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ordersService.getAgentActivity(user.agencyId as string, agentId, {
      from,
      to,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('agent/:agentId/cash-in-hand')
  @Roles(Role.ADMIN, Role.MANAGER)
  async agentCashInHand(@CurrentUser() user: AuthenticatedUser, @Param('agentId') agentId: string) {
    return { cashInHand: await this.agentCash.uncountedFor(user.agencyId as string, agentId) };
  }

  @Get('agent/:agentId/cylinder-stats')
  @Roles(Role.ADMIN, Role.MANAGER)
  agentCylinderStats(
    @CurrentUser() user: AuthenticatedUser,
    @Param('agentId') agentId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.ordersService.getAgentCylinderStats(user.agencyId as string, agentId, { from, to });
  }

  @Get('agent/:agentId/ratings')
  @Roles(Role.ADMIN, Role.MANAGER)
  agentRatings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('agentId') agentId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.orderRatingService.listForAgent(user.agencyId as string, agentId, { from, to });
  }

  // The same people who can list customers and place an order for them.
  @Get('refill-due')
  @Roles(Role.ADMIN, Role.MANAGER)
  refillDue(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.refillDueService.list(user.agencyId as string, Number(limit) || undefined);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.getDetailForUser(id, user.agencyId as string, user);
  }

  @Get(':id/activity')
  activity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.getActivity(id, user.agencyId as string, user);
  }

  @Get(':id/tracking')
  tracking(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.getTracking(id, user.agencyId as string, user);
  }

  // Delivery Pro's "assisted assignment" panel — ranked agent suggestions
  // for a pending order (distance + workload), advisory only.
  @Get(':id/assignment-suggestions')
  @Roles(Role.ADMIN, Role.MANAGER)
  assignmentSuggestions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.getAssignmentSuggestions(user.agencyId as string, id);
  }

  @Post()
  @Roles(Role.CONSUMER, Role.ADMIN, Role.MANAGER)
  place(@CurrentUser() user: AuthenticatedUser, @Body() dto: PlaceOrderDto) {
    // Admins/managers place orders on behalf of a customer (e.g. a phone-in
    // order); consumers can only ever place their own.
    const consumerId =
      user.role === Role.ADMIN || user.role === Role.MANAGER ? dto.consumerId : (user.userId as string);
    if (!consumerId) {
      throw new ConflictAppException(
        'CONSUMER_ID_REQUIRED',
        'consumerId is required when placing an order as admin.',
      );
    }
    return this.ordersService.placeOrder(user.agencyId as string, consumerId, dto, user);
  }

  // Also the reassignment endpoint — see OrdersService.assignDeliveryAgent's
  // own comment. `reason` is only required (checked in the service) when
  // the order is already assigned to someone.
  @Patch(':id/assign')
  @Roles(Role.ADMIN, Role.MANAGER)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('deliveryAgentId') agentId: string,
    @Body('priority') priority?: 'normal' | 'high' | 'urgent' | null,
    @Body('expectedDeliveryBy') expectedDeliveryBy?: string,
    @Body('reason') reason?: string,
  ) {
    return this.ordersService.assignDeliveryAgent(
      user.agencyId as string,
      id,
      agentId,
      priority,
      expectedDeliveryBy ? new Date(expectedDeliveryBy) : undefined,
      reason,
      user,
    );
  }

  /** Several orders at once, from one godown. */
  @Patch('load-truck')
  @Roles(Role.DELIVERY_AGENT)
  loadTruck(@CurrentUser() user: AuthenticatedUser, @Body() dto: LoadTruckDto) {
    return this.ordersService.loadTruck(user.agencyId as string, user.userId as string, dto);
  }

  @Patch(':id/pickup')
  @Roles(Role.DELIVERY_AGENT)
  pickup(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: PickupOrderDto) {
    return this.ordersService.markPickedUp(
      user.agencyId as string,
      id,
      user.userId as string,
      dto.extraQuantity,
      dto.fromGodown,
    );
  }

  /** What a loaded order still needs from the godown. Part-delivered orders too. */
  @Patch(':id/load-more')
  @Roles(Role.DELIVERY_AGENT)
  loadMore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: LoadMoreDto) {
    return this.ordersService.loadMore(user.agencyId as string, id, user.userId as string, dto.quantity);
  }

  @Patch(':id/take')
  @Roles(Role.DELIVERY_AGENT)
  take(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.takeOrder(user.agencyId as string, id, user.userId as string);
  }

  @Post(':id/extra-load')
  @Roles(Role.DELIVERY_AGENT)
  requestExtraLoad(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RequestExtraLoadDto,
  ) {
    return this.ordersService.requestExtraLoad(
      user.agencyId as string,
      id,
      user.userId as string,
      dto.quantity,
      dto.note,
    );
  }

  @Patch(':id/extra-load')
  @Roles(Role.ADMIN, Role.MANAGER)
  decideExtraLoad(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: DecideExtraLoadDto,
  ) {
    return this.ordersService.decideExtraLoad(user.agencyId as string, id, user, dto);
  }

  @Patch(':id/in-transit')
  @Roles(Role.DELIVERY_AGENT)
  inTransit(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.markInTransit(user.agencyId as string, id, user.userId as string);
  }

  // Warehouse-manager witness record — see OrdersService.confirmPickup.
  @Patch(':id/pickup/confirm')
  @Roles(Role.ADMIN, Role.MANAGER)
  confirmPickup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('confirmedQuantity') confirmedQuantity?: Record<string, number>,
  ) {
    return this.ordersService.confirmPickup(user.agencyId as string, id, user, confirmedQuantity);
  }

  // Delivery Pro delivery slots — see OrdersService.confirmSlot. Omit both
  // fields to confirm the customer's proposed window as-is.
  @Patch(':id/confirm-slot')
  @Roles(Role.ADMIN, Role.MANAGER)
  confirmSlot(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ConfirmSlotDto) {
    return this.ordersService.confirmSlot(user.agencyId as string, id, user, dto.windowStart, dto.windowEnd);
  }

  @Patch(':id/deliver')
  @LimitDeliveryOtp()
  @Roles(Role.DELIVERY_AGENT)
  deliver(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: DeliverOrderDto) {
    return this.ordersService.deliver(user.agencyId as string, id, user.userId as string, dto);
  }

  @Post(':id/customer-location')
  @Roles(Role.DELIVERY_AGENT)
  saveCustomerLocation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateLocationDto,
  ) {
    return this.doorLocation.save(user.agencyId as string, id, user.userId as string, dto);
  }

  @Patch(':id/cancel')
  @Roles(Role.ADMIN, Role.MANAGER)
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: CancelOrderDto) {
    return this.ordersService.cancel(
      user.agencyId as string,
      id,
      user.userId as string,
      user,
      false,
      dto.reason,
      dto.returnToWarehouse,
    );
  }

  @Patch(':id/cancel-mine')
  @Roles(Role.CONSUMER)
  cancelMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CustomerCancelDto,
  ) {
    return this.ordersService.cancelByCustomer(user.agencyId as string, id, user.userId as string, dto);
  }

  @Patch(':id/visit-failed')
  @Roles(Role.DELIVERY_AGENT)
  visitFailed(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReportFailedVisitDto,
  ) {
    return this.ordersService.reportFailedVisit(user.agencyId as string, id, user.userId as string, dto);
  }

  @Patch(':id/visit-again')
  @Roles(Role.ADMIN, Role.MANAGER)
  visitAgain(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.allowAnotherVisit(user.agencyId as string, id, user);
  }

  @Patch(':id/rating')
  @Roles(Role.CONSUMER)
  rate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: RateOrderDto) {
    return this.orderRatingService.rate(
      user.agencyId as string,
      id,
      user.userId as string,
      dto.stars,
      dto.note,
    );
  }

  @Patch(':id/verify-customer')
  @Roles(Role.CONSUMER)
  verifyCustomer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.verifyCustomer(user.agencyId as string, id, user.userId as string);
  }

  @Patch(':id/verify-admin')
  @Roles(Role.ADMIN, Role.MANAGER)
  verifyAdmin(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CompleteOrderDto,
  ) {
    return this.ordersService.verifyAdmin(
      user.agencyId as string,
      id,
      user.userId as string,
      user,
      false,
      dto.settlements ?? dto.settlement,
    );
  }

  // Close a part-delivered order with what was delivered (e.g. 8 of 10).
  @Patch(':id/complete-partial')
  @Roles(Role.ADMIN, Role.MANAGER)
  completePartial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CompletePartialDto,
  ) {
    return this.ordersService.completePartial(user.agencyId as string, id, user, dto);
  }

  /** The agent closes their own order, or asks to, depending on the agency setting. */
  @Patch(':id/complete-mine')
  @Roles(Role.DELIVERY_AGENT)
  completeMine(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CompleteByAgentDto,
  ) {
    return this.ordersService.completeByAgent(user.agencyId as string, id, user.userId as string, dto);
  }

  @Patch(':id/reject-completion')
  @Roles(Role.ADMIN, Role.MANAGER)
  rejectCompletion(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ordersService.rejectCompletion(user.agencyId as string, id, user);
  }

  @Get(':id/tax-invoice')
  @Roles(Role.ADMIN, Role.MANAGER, Role.CONSUMER)
  async taxInvoice(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const agencyId = user.agencyId as string;
    // Checks that this person may see the order.
    const order = await this.ordersService.getDetailForUser(id, agencyId, user);
    return this.taxInvoiceService.getForOrder(agencyId, order);
  }

  // Only for orders completed before GST was set up. The rest get theirs on completion.
  @Post(':id/tax-invoice')
  @Roles(Role.ADMIN)
  issueTaxInvoice(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.taxInvoiceService.issue(user.agencyId as string, id);
  }

  // Real (not just UI-hidden) gate — see UsersController's identical helper.
  private async assertAnalyticsExportEnabled(agencyId: string): Promise<void> {
    const enabled = await this.agenciesService.hasFeature(agencyId, 'analyticsExport');
    if (!enabled) {
      throw new ConflictAppException(
        'ANALYTICS_EXPORT_NOT_ON_PLAN',
        'CSV export is not enabled for your agency. Ask your admin to upgrade the plan.',
      );
    }
  }
}
