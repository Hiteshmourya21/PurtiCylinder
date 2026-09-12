import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from './agencies.service';
import { UpdateAgencyConfigDto } from './dto/update-agency-config.dto';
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
  findAll() {
    return this.agenciesService.findAll();
  }

  @Patch('platform/agencies/:id/plan')
  @Roles(Role.PLATFORM_ADMIN)
  assignPlan(@Param('id') id: string, @Body('planId') planId: string) {
    return this.agenciesService.assignPlan(id, planId);
  }
}
