import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { sanitizeUser } from '../../common/utils/sanitize-user.util';
import { AuthService } from './auth.service';
import { CreateAgencyForPlatformDto } from './dto/create-agency-for-platform.dto';

// Platform-operator-initiated agency creation (utility portal) — distinct
// from the self-serve `POST /auth/register-agency` (which is @Public() and
// issues tokens for the new admin). This never logs the operator in as the
// new agency; it just provisions it.
@ApiTags('platform-agencies')
@ApiBearerAuth()
@Roles(Role.PLATFORM_ADMIN)
@Controller()
export class PlatformAgenciesController {
  constructor(private readonly authService: AuthService) {}

  @Post('platform/agencies')
  async create(@Body() dto: CreateAgencyForPlatformDto) {
    const { agency, admin } = await this.authService.createAgencyForPlatform(dto);
    return { agency, admin: sanitizeUser(admin) };
  }
}
