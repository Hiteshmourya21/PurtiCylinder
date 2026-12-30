import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ApprovalsService } from './approvals.service';

@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  /** What waits for the caller's own answer. */
  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.CONSUMER, Role.DELIVERY_AGENT)
  list(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.approvals.listFor(user, Number(limit) || undefined);
  }
}
