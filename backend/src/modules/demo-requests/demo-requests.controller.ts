import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { DemoRequestsService } from './demo-requests.service';
import { CreateDemoRequestDto } from './dto/create-demo-request.dto';
import { ListDemoRequestsDto } from './dto/list-demo-requests.dto';
import { UpdateDemoRequestDto } from './dto/update-demo-request.dto';

@ApiTags('demo-requests')
@Controller()
export class DemoRequestsController {
  constructor(private readonly demoRequests: DemoRequestsService) {}

  // Per IP. Behind a proxy, TRUST_PROXY_HOPS must be set or every visitor
  // shares one allowance.
  @Post('demo-requests')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { ttl: 3_600_000, limit: 20 } })
  create(@Body() dto: CreateDemoRequestDto) {
    return this.demoRequests.create(dto);
  }

  @Get('platform/demo-requests')
  @ApiBearerAuth()
  @Roles(Role.PLATFORM_ADMIN)
  list(@Query() query: ListDemoRequestsDto) {
    return this.demoRequests.list(query);
  }

  @Patch('platform/demo-requests/:id')
  @ApiBearerAuth()
  @Roles(Role.PLATFORM_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateDemoRequestDto) {
    return this.demoRequests.update(id, dto);
  }
}
