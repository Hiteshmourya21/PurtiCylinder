import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { ConflictAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { toCsv } from '../../common/utils/csv.util';
import { costOf, WarehousesService } from './warehouses.service';
import { AgenciesService } from '../agencies/agencies.service';
import { BuyCylindersDto, GiveBackCylindersDto, ReceiveFilledDto } from './dto/factory-trade.dto';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { FactoryMovementDto, ManualAdjustmentDto, TransferStockDto } from './dto/stock-quantities.dto';

@ApiTags('warehouses')
@ApiBearerAuth()
@Controller('warehouses')
@Roles(Role.ADMIN)
export class WarehousesController {
  constructor(
    private readonly warehousesService: WarehousesService,
    private readonly agenciesService: AgenciesService,
  ) {}

  // Overrides the controller's admin-only default — a delivery agent needs
  // to see warehouse names/ids to pick one when returning empties; a
  // manager needs the same read access to operate day-to-day.
  @Get()
  @Roles(Role.ADMIN, Role.DELIVERY_AGENT, Role.MANAGER)
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.listByAgency(user.agencyId as string);
  }

  @Get('low-stock')
  @Roles(Role.ADMIN, Role.MANAGER)
  lowStock(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.getLowStockSummary(user.agencyId as string);
  }

  @Get('movements/export')
  async exportMovements(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
    @Query('type') type?: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    await this.assertAnalyticsExportEnabled(user.agencyId as string);
    const { data } = await this.warehousesService.getMovementHistory(user.agencyId as string, {
      type,
      warehouseId,
      from,
      to,
      limit: 5000,
    });
    const rows = data.map((m: any) => ({
      Date: m.orderedAt,
      Type: m.type,
      Warehouse: m.warehouse?.name ?? '',
      'Related Warehouse': m.relatedWarehouse?.name ?? '',
      'Filled Change': JSON.stringify(m.filledChange ?? {}),
      'Empty Change': JSON.stringify(m.emptyChange ?? {}),
      'Faulty Change': JSON.stringify(m.faultyChange ?? {}),
      'At Factory Change': JSON.stringify(m.factoryChange ?? {}),
      Paid: m.cost ? m.cost.cylinders + m.cost.gas + m.cost.other : '',
      Refund: m.refund ?? '',
      'Recorded By': m.recordedBy?.name ?? '',
      Note: m.note ?? '',
    }));
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="inventory-movements.csv"');
    res.send(csv);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWarehouseDto) {
    return this.warehousesService.create(user.agencyId as string, dto);
  }

  @Post(':id/buy')
  buy(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: BuyCylindersDto) {
    return this.warehousesService.buyCylinders(user.agencyId as string, id, user.userId as string, dto);
  }

  @Post(':id/give-back')
  giveBack(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: GiveBackCylindersDto,
  ) {
    return this.warehousesService.giveBackCylinders(user.agencyId as string, id, user.userId as string, dto);
  }

  @Post(':id/factory-in')
  @Roles(Role.ADMIN, Role.MANAGER)
  factoryIn(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ReceiveFilledDto) {
    const cost = costOf(dto);
    if (cost && user.role !== Role.ADMIN) {
      throw new ForbiddenAppException('OWNER_ENTERS_COST', 'Only the owner can enter what was paid.');
    }
    return this.warehousesService.recordFactoryMovement({
      agencyId: user.agencyId as string,
      warehouseId: id,
      type: FactoryMovementType.FILLED_IN,
      quantities: dto.quantities,
      recordedBy: user.userId as string,
      actor: user,
      cost,
      note: dto.note?.trim() || undefined,
    });
  }

  @Post(':id/factory-out')
  @Roles(Role.ADMIN, Role.MANAGER)
  factoryOut(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FactoryMovementDto,
  ) {
    return this.warehousesService.recordFactoryMovement({
      agencyId: user.agencyId as string,
      warehouseId: id,
      type: FactoryMovementType.EMPTY_OUT,
      quantities: dto.quantities,
      recordedBy: user.userId as string,
      actor: user,
    });
  }

  @Post(':id/faulty-out')
  @Roles(Role.ADMIN, Role.MANAGER)
  faultyOut(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FactoryMovementDto,
  ) {
    return this.warehousesService.recordFactoryMovement({
      agencyId: user.agencyId as string,
      warehouseId: id,
      type: FactoryMovementType.FAULTY_OUT,
      quantities: dto.quantities,
      recordedBy: user.userId as string,
      actor: user,
    });
  }

  @Post(':id/transfer')
  @Roles(Role.ADMIN, Role.MANAGER)
  transfer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransferStockDto) {
    return this.warehousesService.transferStock(
      id,
      dto.toWarehouseId,
      user.agencyId as string,
      { filled: dto.filled, empty: dto.empty },
      user.userId as string,
      user,
    );
  }

  @Post(':id/adjust')
  @Roles(Role.ADMIN, Role.MANAGER)
  adjust(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ManualAdjustmentDto) {
    return this.warehousesService.manualAdjustment({
      agencyId: user.agencyId as string,
      warehouseId: id,
      changes: { filled: dto.filled, empty: dto.empty, factory: dto.factory },
      note: dto.note,
      recordedBy: user.userId as string,
      actor: user,
    });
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
