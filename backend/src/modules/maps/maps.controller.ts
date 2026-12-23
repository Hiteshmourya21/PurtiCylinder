import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { ExpandLinkDto } from './expand-link.dto';
import { MapsLinkService } from './maps-link.service';

@ApiTags('maps')
@ApiBearerAuth()
@Controller('maps')
export class MapsController {
  constructor(private readonly links: MapsLinkService) {}

  // A POST, so that a customer's place never ends up in a web address or a log.
  @Post('expand-link')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.MANAGER)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  expand(@Body() dto: ExpandLinkDto) {
    return this.links.expand(dto.url);
  }
}
