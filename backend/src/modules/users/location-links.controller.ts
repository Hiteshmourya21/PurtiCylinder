import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { OpenLocationLinkDto, SaveLocationLinkDto } from './dto/location-link.dto';
import { LocationLinksService } from './location-links.service';

@ApiTags('users')
@Controller()
export class LocationLinksController {
  constructor(private readonly links: LocationLinksService) {}

  @Post('users/:id/location-link')
  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.MANAGER)
  create(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.links.create(user.agencyId as string, id, user);
  }

  // Both are POST, so that the token stays out of web addresses and logs.
  @Post('location-links/open')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  open(@Body() dto: OpenLocationLinkDto) {
    return this.links.open(dto.token);
  }

  @Post('location-links/save')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  save(@Body() dto: SaveLocationLinkDto) {
    return this.links.save(dto.token, dto);
  }
}
