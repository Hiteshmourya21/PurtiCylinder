import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AddOnsService } from './add-ons.service';
import { UpsertAddOnDto } from './dto/upsert-add-on.dto';

// Platform-operator only (the utility portal) — agency admins never call
// this directly, they just see the resolved effect via /agency/configuration.
@ApiTags('platform-add-ons')
@ApiBearerAuth()
@Roles(Role.PLATFORM_ADMIN)
@Controller('platform/add-ons')
export class AddOnsController {
  constructor(private readonly addOnsService: AddOnsService) {}

  @Get()
  findAll(@Query('includeInactive') includeInactive?: string) {
    return this.addOnsService.findAll({ includeInactive: includeInactive === 'true' });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.addOnsService.findById(id);
  }

  @Post()
  create(@Body() dto: UpsertAddOnDto) {
    return this.addOnsService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: Partial<UpsertAddOnDto>) {
    return this.addOnsService.update(id, dto);
  }

  @Delete(':id')
  deactivate(@Param('id') id: string) {
    return this.addOnsService.deactivate(id);
  }
}
