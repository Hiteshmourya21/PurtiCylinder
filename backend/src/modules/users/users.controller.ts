import { Body, Controller, Get, Param, Patch, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException, ForbiddenAppException } from '../../common/exceptions/app.exception';
import { isPlaceholderEmail } from '../../common/utils/placeholder-email.util';
import { LimitPasswordCheck } from '../../common/throttling/limits';
import { toCsv } from '../../common/utils/csv.util';
import { UsersService } from './users.service';
import { AgenciesService } from '../agencies/agencies.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdatePermissionsDto } from './dto/update-permissions.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateSelfDto } from './dto/update-self.dto';
import { LegalConsentDto } from './dto/legal-consent.dto';
import { SetPasswordDto } from './dto/set-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly agenciesService: AgenciesService,
  ) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.DELIVERY_AGENT)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('role') role?: Role,
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
    @Query('owesUdhar') owesUdhar?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    // A delivery agent can only ever list customers (e.g. to pick one when
    // collecting empties) — never other agents/admins, regardless of what
    // `role` they pass. A manager can list customers and delivery agents
    // (both are managerVisible pages), but never admins/managers/platform
    // staff, regardless of what `role` they pass either.
    const effectiveRole =
      user.role === Role.DELIVERY_AGENT
        ? Role.CONSUMER
        : user.role === Role.MANAGER && role !== Role.CONSUMER && role !== Role.DELIVERY_AGENT
          ? Role.CONSUMER
          : role;
    return this.usersService.searchByAgency(user.agencyId as string, effectiveRole, {
      search,
      isActive: isActive != null ? isActive === 'true' : undefined,
      owesUdhar: owesUdhar === 'true',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post()
  @Roles(Role.ADMIN)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUserDto) {
    return this.usersService.createTenantUser(user.agencyId as string, dto);
  }

  @Get('export')
  @Roles(Role.ADMIN)
  async export(@CurrentUser() user: AuthenticatedUser, @Res() res: Response, @Query('role') role?: Role) {
    await this.assertAnalyticsExportEnabled(user.agencyId as string);
    const list = await this.usersService.listByAgency(user.agencyId as string, role);
    const rows = list.map((u: any) => ({
      Name: u.name,
      Email: isPlaceholderEmail(u.email) ? '' : u.email,
      Phone: u.phone ?? '',
      Address: u.address ?? '',
      Role: u.role,
      'Udhar Balance': u.udharBalanceCache ?? 0,
      'Udhar Limit': u.udharLimit ?? '',
      Status: u.isActive ? 'Active' : 'Inactive',
      'Joined On': u.createdAt,
    }));
    const csv = toCsv(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${role ?? 'users'}.csv"`);
    res.send(csv);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.findByIdOrThrow(user.userId as string);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateSelfDto) {
    return this.usersService.updateSelf(user.userId as string, dto);
  }

  // No @Roles restriction — every role can change their own password.
  @Patch('me/password')
  @LimitPasswordCheck()
  async changePassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto) {
    await this.usersService.changePassword(user.userId as string, dto);
    return { success: true };
  }

  // Every role, for themselves only: nobody can agree for someone else.
  @Post('me/legal-consent')
  recordLegalConsent(@CurrentUser() user: AuthenticatedUser, @Body() dto: LegalConsentDto) {
    return this.usersService.recordLegalConsent(user.userId as string, dto);
  }

  // Called by the web app once it receives an FCM token from the native
  // shell over the bridge — the shell never calls this API itself. Idempotent.
  @Post('me/device-token')
  async registerDeviceToken(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegisterDeviceTokenDto) {
    await this.usersService.registerDeviceToken(user.userId as string, dto.token, dto.previousToken);
    return { success: true };
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.DELIVERY_AGENT)
  async findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    const target = await this.usersService.findByIdScopedOrThrow(id, user.agencyId as string);
    // findByIdScopedOrThrow is a shared low-level lookup used all over the
    // backend (attendance, orders, intelligence, ...) — the "a manager may
    // only look up a customer/agent, never another admin/manager" rule
    // belongs here, at the route a manager can actually reach, not on the
    // shared service method.
    if (user.role === Role.MANAGER && target.role !== Role.CONSUMER && target.role !== Role.DELIVERY_AGENT) {
      throw new ForbiddenAppException(
        'MANAGER_PERMISSION_DENIED',
        'You do not have permission to view this.',
      );
    }
    return target;
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(id, user.agencyId as string, dto, user);
  }

  @Patch(':id/permissions')
  @Roles(Role.ADMIN)
  setPermissions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdatePermissionsDto,
  ) {
    return this.usersService.setPermissions(user.agencyId as string, id, dto);
  }

  @Put(':id/password')
  @Roles(Role.ADMIN)
  async setCustomerPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SetPasswordDto,
  ) {
    await this.usersService.setCustomerPassword(user.agencyId as string, id, dto.password);
    return { success: true };
  }

  // Real (not just UI-hidden) gate — CSV export is a plan feature, and
  // hiding the button in the frontend was never a substitute for checking
  // it here. Mirrors DeliveryController.updateLocation's controller-level
  // AgenciesService.hasFeature() check — this is a cross-cutting plan
  // concern, not core user-domain logic.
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
