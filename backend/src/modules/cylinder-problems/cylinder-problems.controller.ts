import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { LimitDeliveryOtp } from '../../common/throttling/limits';
import { CylinderProblemsService } from './cylinder-problems.service';
import {
  AssignCylinderProblemDto,
  CompleteCylinderProblemDto,
  RejectCylinderProblemDto,
  ReportCylinderProblemDto,
  ReturnFaultyDto,
} from './dto/cylinder-problem.dto';

@ApiTags('cylinder-problems')
@ApiBearerAuth()
@Controller('cylinder-problems')
export class CylinderProblemsController {
  constructor(private readonly problems: CylinderProblemsService) {}

  @Post()
  @Roles(Role.CONSUMER, Role.ADMIN, Role.MANAGER)
  report(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReportCylinderProblemDto) {
    return this.problems.report(user.agencyId as string, user, dto);
  }

  // A customer and an agent see only their own.
  @Get()
  @Roles(Role.CONSUMER, Role.ADMIN, Role.MANAGER, Role.DELIVERY_AGENT)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('orderId') orderId?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.problems.list(user.agencyId as string, user, {
      orderId,
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Patch('return-faulty')
  @Roles(Role.DELIVERY_AGENT)
  returnFaulty(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReturnFaultyDto) {
    return this.problems.returnFaulty(
      user.agencyId as string,
      user.userId as string,
      dto.warehouseId,
      dto.quantities,
    );
  }

  @Patch(':id/assign')
  @Roles(Role.ADMIN, Role.MANAGER)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AssignCylinderProblemDto,
  ) {
    return this.problems.assign(user.agencyId as string, id, user, dto.agentId);
  }

  @Patch(':id/reject')
  @Roles(Role.ADMIN, Role.MANAGER)
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RejectCylinderProblemDto,
  ) {
    return this.problems.reject(user.agencyId as string, id, user, dto.note);
  }

  @Patch(':id/load')
  @Roles(Role.DELIVERY_AGENT)
  load(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.problems.load(user.agencyId as string, id, user.userId as string);
  }

  @Patch(':id/complete')
  @Roles(Role.DELIVERY_AGENT)
  @LimitDeliveryOtp()
  complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CompleteCylinderProblemDto,
  ) {
    return this.problems.complete(user.agencyId as string, id, user.userId as string, dto.otp);
  }
}
