import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { SystemStatsService } from './system-stats.service';

@ApiTags('platform')
@ApiBearerAuth()
@Controller('platform/system-stats')
@Roles(Role.PLATFORM_ADMIN)
export class SystemStatsController {
  constructor(private readonly systemStats: SystemStatsService) {}

  @Get()
  get() {
    return this.systemStats.get();
  }
}
