import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AgenciesService } from '../agencies/agencies.service';
import { PERMISSIONS_BY_ROLE, resolvePermissions } from './permissions/personal-permissions';
import { UsersService } from './users.service';

// Here and not in AgenciesModule: it needs the person too, and UsersModule
// already depends on AgenciesModule.
@ApiTags('agency')
@ApiBearerAuth()
@Controller()
export class MyConfigurationController {
  constructor(
    private readonly agenciesService: AgenciesService,
    private readonly usersService: UsersService,
  ) {}

  /** The agency's settings. An agent or a customer gets what applies to them, their own rules included. */
  @Get('agency/configuration')
  async getMyConfiguration(@CurrentUser() user: AuthenticatedUser) {
    const configuration = await this.agenciesService.getResolvedConfiguration(user.agencyId as string);
    if (!user.role || !PERMISSIONS_BY_ROLE[user.role]) return configuration;
    const person = await this.usersService.findByIdOrThrow(user.userId as string);
    const permissions = resolvePermissions(configuration.businessConfig, person);
    return { ...configuration, businessConfig: { ...configuration.businessConfig, ...permissions } };
  }
}
