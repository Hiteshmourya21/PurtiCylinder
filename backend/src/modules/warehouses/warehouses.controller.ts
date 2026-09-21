import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { toCsv } from '../../common/utils/csv.util';
import { WarehousesService } from './warehouses.service';
import { AgenciesService } from '../agencies/agencies.service';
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
  // to see warehouse names/ids to pick one when returning empties.
  @Get()
  @Roles(Role.ADMIN, Role.DELIVERY_AGENT)
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.listByAgency(user.agencyId as string);
  }

  @Get('low-stock')
  lowStock(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.getLowStockSummary(user.agencyId as string);
  }

  @Get('movements')
  allMovements(
    @CurrentUser() user: AuthenticatedUser,
    @Query('type') type?: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.warehousesService.getMovementHistory(user.agencyId as string, {
      type,
      warehouseId,
      from,
      to,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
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

  @Get(':id/movements')
  movements(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.warehousesService.getMovementHistory(user.agencyId as string, {
      warehouseId: id,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post(':id/factory-in')
  factoryIn(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: FactoryMovementDto,
  ) {
    return this.warehousesService.recordFactoryMovement({
      agencyId: user.agencyId as string,
      warehouseId: id,
      type: FactoryMovementType.FILLED_IN,
      quantities: dto.quantities,
      recordedBy: user.userId as string,
    });
  }

  @Post(':id/factory-out')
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
    });
  }

  @Post(':id/transfer')
  transfer(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransferStockDto) {
    return this.warehousesService.transferStock(
      id,
      dto.toWarehouseId,
      user.agencyId as string,
      { filled: dto.filled, empty: dto.empty },
      user.userId as string,
    );
  }

  @Post(':id/adjust')
  adjust(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: ManualAdjustmentDto) {
    return this.warehousesService.manualAdjustment({
      agencyId: user.agencyId as string,
      warehouseId: id,
      changes: { filled: dto.filled, empty: dto.empty },
      note: dto.note,
      recordedBy: user.userId as string,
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
