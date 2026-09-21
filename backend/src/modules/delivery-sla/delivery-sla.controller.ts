import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { DeliverySlaService } from './delivery-sla.service';

@ApiTags('delivery-sla')
@ApiBearerAuth()
@Controller('delivery')
@Roles(Role.ADMIN)
export class DeliverySlaController {
  constructor(private readonly deliverySla: DeliverySlaService) {}

  @Get('ops-summary')
  opsSummary(@CurrentUser() user: AuthenticatedUser) {
    return this.deliverySla.getOpsSummary(user.agencyId as string);
  }

  @Get('exceptions')
  exceptions(@CurrentUser() user: AuthenticatedUser) {
    return this.deliverySla.getExceptions(user.agencyId as string);
  }

  @Get('agents/:agentId/performance')
  agentPerformance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('agentId') agentId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from ? new Date(from) : new Date(toDate.getTime() - 29 * 24 * 60 * 60 * 1000);
    return this.deliverySla.getAgentPerformance(user.agencyId as string, agentId, fromDate, toDate);
  }

  @Get('area-performance')
  areaPerformance(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from ? new Date(from) : new Date(toDate.getTime() - 29 * 24 * 60 * 60 * 1000);
    return this.deliverySla.getAreaPerformance(user.agencyId as string, fromDate, toDate);
  }
}
