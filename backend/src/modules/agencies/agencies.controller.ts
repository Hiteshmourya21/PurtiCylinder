import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from './agencies.service';
import { UpdateAgencyConfigDto } from './dto/update-agency-config.dto';
import { MaintenanceDateDto } from './dto/maintenance-date.dto';
import { UpdateThemeDto } from './dto/update-theme.dto';

@ApiTags('agency')
@ApiBearerAuth()
@Controller()
export class AgenciesController {
  constructor(private readonly agenciesService: AgenciesService) {}

  @Get('agency/configuration')
  getMyConfiguration(@CurrentUser() user: AuthenticatedUser) {
    return this.agenciesService.getResolvedConfiguration(user.agencyId as string);
  }

  @Patch('agency/config')
  @Roles(Role.ADMIN)
  updateConfig(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateAgencyConfigDto) {
    return this.agenciesService.updateConfig(user.agencyId as string, dto);
  }

  @Get('theme')
  getTheme(@CurrentUser() user: AuthenticatedUser) {
    return this.agenciesService.getResolvedTheme(user.agencyId as string | null);
  }

  @Patch('agency/theme')
  @Roles(Role.ADMIN)
  updateTheme(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateThemeDto) {
    return this.agenciesService.updateTheme(user.agencyId as string, dto);
  }

  @Get('platform/agencies')
  @Roles(Role.PLATFORM_ADMIN)
  search(
    @Query('search') search?: string,
    @Query('status') status?: 'active' | 'suspended',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('includeArchived') includeArchived?: string,
  ) {
    return this.agenciesService.search({
      search,
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      includeArchived: includeArchived === 'true',
    });
  }

  @Get('platform/agencies/:id')
  @Roles(Role.PLATFORM_ADMIN)
  getPlatformDetail(@Param('id') id: string) {
    return this.agenciesService.getPlatformDetail(id);
  }

  @Patch('platform/agencies/:id/plan')
  @Roles(Role.PLATFORM_ADMIN)
  assignPlan(@Param('id') id: string, @Body('planId') planId: string) {
    return this.agenciesService.assignPlan(id, planId);
  }

  @Get('platform/maintenance-due')
  @Roles(Role.PLATFORM_ADMIN)
  listMaintenanceDue() {
    return this.agenciesService.listMaintenanceDue();
  }

  @Post('platform/agencies/:id/maintenance/paid')
  @Roles(Role.PLATFORM_ADMIN)
  markMaintenancePaid(@Param('id') id: string, @Body() dto: MaintenanceDateDto) {
    return this.agenciesService.markMaintenancePaid(id, dto.dueAt);
  }

  @Patch('platform/agencies/:id/maintenance')
  @Roles(Role.PLATFORM_ADMIN)
  setMaintenanceDue(@Param('id') id: string, @Body() dto: MaintenanceDateDto) {
    return this.agenciesService.setMaintenanceDue(id, dto.dueAt);
  }

  @Patch('platform/agencies/:id/suspend')
  @Roles(Role.PLATFORM_ADMIN)
  suspend(@Param('id') id: string) {
    return this.agenciesService.suspend(id);
  }

  @Patch('platform/agencies/:id/reactivate')
  @Roles(Role.PLATFORM_ADMIN)
  reactivate(@Param('id') id: string) {
    return this.agenciesService.reactivate(id);
  }

  @Delete('platform/agencies/:id')
  @Roles(Role.PLATFORM_ADMIN)
  archive(@Param('id') id: string) {
    return this.agenciesService.archive(id);
  }

  @Patch('platform/agencies/:id/addons')
  @Roles(Role.PLATFORM_ADMIN)
  assignAddOn(@Param('id') id: string, @Body('addOnId') addOnId: string) {
    return this.agenciesService.assignAddOn(id, addOnId);
  }

  @Delete('platform/agencies/:id/addons/:addOnId')
  @Roles(Role.PLATFORM_ADMIN)
  removeAddOn(@Param('id') id: string, @Param('addOnId') addOnId: string) {
    return this.agenciesService.removeAddOn(id, addOnId);
  }
}
