import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { InventoryAdjustmentsService } from './inventory-adjustments.service';
import { CreateInventoryAdjustmentDto } from './dto/create-inventory-adjustment.dto';

@ApiTags('inventory-adjustments')
@ApiBearerAuth()
@Controller('inventory-adjustments')
@Roles(Role.ADMIN, Role.MANAGER)
export class InventoryAdjustmentsController {
  constructor(private readonly service: InventoryAdjustmentsService) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateInventoryAdjustmentDto) {
    return this.service.adjust(user.agencyId as string, { ...dto, performedBy: user.userId as string }, user);
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('targetUserId') targetUserId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.listForTarget(user.agencyId as string, targetUserId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
