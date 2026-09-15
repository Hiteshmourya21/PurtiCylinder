import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ConflictAppException } from '../../common/exceptions/app.exception';
import { PerformanceTargetsService } from './performance-targets.service';
import { CreatePerformanceTargetDto } from './dto/create-performance-target.dto';

// Managing Pro — admin sets targets for a delivery agent; both admin and
// the agent themselves can read the agent's own targets + achievement.
@ApiTags('performance-targets')
@ApiBearerAuth()
@Controller('performance-targets')
export class PerformanceTargetsController {
  constructor(private readonly targetsService: PerformanceTargetsService) {}

  @Post()
  @Roles(Role.ADMIN)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePerformanceTargetDto) {
    return this.targetsService.create(user.agencyId as string, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query('userId') userId?: string) {
    // Admin can look up any agent's targets; a delivery agent can only ever
    // see their own — never someone else's.
    if (user.role === Role.DELIVERY_AGENT) {
      return this.targetsService.listForUser(user.agencyId as string, user.userId as string);
    }
    if (!userId) {
      throw new ConflictAppException('USER_ID_REQUIRED', 'userId is required.');
    }
    return this.targetsService.listForUser(user.agencyId as string, userId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.targetsService.delete(user.agencyId as string, id);
  }
}
