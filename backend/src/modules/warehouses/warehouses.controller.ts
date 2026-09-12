import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { WarehousesService } from './warehouses.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { FactoryMovementDto, TransferStockDto } from './dto/stock-quantities.dto';

@ApiTags('warehouses')
@ApiBearerAuth()
@Controller('warehouses')
@Roles(Role.ADMIN)
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.warehousesService.listByAgency(user.agencyId as string);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWarehouseDto) {
    return this.warehousesService.create(user.agencyId as string, dto);
  }

  @Get(':id/movements')
  movements(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.warehousesService.getMovementHistory(user.agencyId as string, id);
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
    return this.warehousesService.transferStock(id, dto.toWarehouseId, user.agencyId as string, {
      filled: dto.filled,
      empty: dto.empty,
    });
  }
}
