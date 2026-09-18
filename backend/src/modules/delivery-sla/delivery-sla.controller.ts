import { Controller, Get } from '@nestjs/common';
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
}
