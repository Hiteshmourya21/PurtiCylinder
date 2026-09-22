import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ManagerApprovalsService } from './manager-approvals.service';

@ApiTags('manager-approvals')
@ApiBearerAuth()
@Controller()
export class ManagerApprovalsController {
  constructor(private readonly managerApprovals: ManagerApprovalsService) {}

  // Admin's queue of manager requests awaiting a 2-step-verification
  // decision — the Action Center's "Manager Approvals" card is the primary
  // consumer.
  @Get('manager-actions')
  @Roles(Role.ADMIN)
  listPending(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.managerApprovals.listPending(
      user.agencyId as string,
      page ? Number(page) : undefined,
      limit ? Number(limit) : undefined,
    );
  }

  // A manager's own view of what they've submitted (any status) — so they
  // can see a request is still pending or was rejected, without the
  // "no interest in analytics" audit trail itself being exposed to them.
  @Get('manager-actions/mine')
  @Roles(Role.MANAGER)
  listMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.managerApprovals.listMine(
      user.agencyId as string,
      user.userId as string,
      page ? Number(page) : undefined,
      limit ? Number(limit) : undefined,
    );
  }

  @Patch('manager-actions/:id/approve')
  @Roles(Role.ADMIN)
  approve(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.managerApprovals.approve(user.agencyId as string, id, user);
  }

  @Patch('manager-actions/:id/reject')
  @Roles(Role.ADMIN)
  reject(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body('reason') reason?: string) {
    return this.managerApprovals.reject(user.agencyId as string, id, user, reason);
  }

  // Admin-only, per the user's own framing — "admin needs to see what he
  // [the manager] is doing." Optional ?managerId= to scope to one manager
  // (the manager detail page's Audit Trail tab).
  @Get('audit-log')
  @Roles(Role.ADMIN)
  listAuditLog(
    @CurrentUser() user: AuthenticatedUser,
    @Query('managerId') managerId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.managerApprovals.listAuditLog(
      user.agencyId as string,
      managerId,
      page ? Number(page) : undefined,
      limit ? Number(limit) : undefined,
    );
  }
}
