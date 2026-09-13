import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { PlansService } from './plans.service';
import { UpsertPlanDto } from './dto/upsert-plan.dto';

// Platform-operator only (the future utility portal) — agency admins never
// call this directly, they just see the resolved effect via /agency/configuration.
@ApiTags('platform-plans')
@ApiBearerAuth()
@Roles(Role.PLATFORM_ADMIN)
@Controller('platform/plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  findAll(@Query('includeInactive') includeInactive?: string) {
    return this.plansService.findAll({ includeInactive: includeInactive === 'true' });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.plansService.findById(id);
  }

  @Post()
  create(@Body() dto: UpsertPlanDto) {
    return this.plansService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: Partial<UpsertPlanDto>) {
    return this.plansService.update(id, dto);
  }

  @Delete(':id')
  deactivate(@Param('id') id: string) {
    return this.plansService.deactivate(id);
  }
}
