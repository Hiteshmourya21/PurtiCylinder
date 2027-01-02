import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CylinderHistoryDto } from './cylinder-history.dto';
import { CylinderStockService } from './cylinder-stock.service';

// On every plan, like the stock itself.
@ApiTags('cylinder-stock')
@ApiBearerAuth()
@Controller('cylinder-stock')
@Roles(Role.ADMIN, Role.MANAGER)
export class CylinderStockController {
  constructor(private readonly stock: CylinderStockService) {}

  @Get()
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.stock.getOverview(user.agencyId as string);
  }

  @Get('history')
  async history(@CurrentUser() user: AuthenticatedUser, @Query() query: CylinderHistoryDto) {
    const { from, to, beforeAt, beforeId, group, warehouseId } = query;
    const page = await this.stock.listHistory(
      user.agencyId as string,
      {
        from: new Date(from),
        to: new Date(to),
        before: beforeAt && beforeId ? { at: new Date(beforeAt), id: beforeId } : undefined,
      },
      { group, warehouseId },
    );
    if (user.role === Role.ADMIN) return page;
    // What the agency paid is for the owner only.
    return { ...page, data: page.data.map((row) => ({ ...row, cost: null, refund: null })) };
  }
}
