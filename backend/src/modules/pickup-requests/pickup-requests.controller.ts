import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { PickupRequestsService } from './pickup-requests.service';
import { CreatePickupRequestDto } from './dto/create-pickup-request.dto';
import { RespondPickupRequestDto } from './dto/respond-pickup-request.dto';

@ApiTags('pickup-requests')
@ApiBearerAuth()
@Controller('pickup-requests')
export class PickupRequestsController {
  constructor(private readonly pickupRequestsService: PickupRequestsService) {}

  @Post()
  @Roles(Role.DELIVERY_AGENT)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePickupRequestDto) {
    return this.pickupRequestsService.create(user.agencyId as string, user.userId as string, dto);
  }

  // Shared by both roles that can see their own requests — an agent sees
  // what they've asked for, a customer sees what's been asked of them.
  // The office sees what waits for its answer, whatever the filters say.
  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const filters = {
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    };
    if (user.role === Role.DELIVERY_AGENT) {
      return this.pickupRequestsService.listForAgent(user.agencyId as string, user.userId as string, filters);
    }
    if (user.role === Role.CONSUMER) {
      return this.pickupRequestsService.listForCustomer(
        user.agencyId as string,
        user.userId as string,
        filters,
      );
    }
    const data = await this.pickupRequestsService.listForOffice(user);
    return { data, total: data.length, page: 1, limit: 100 };
  }

  // For a customer without a phone. The service checks a manager's permission.
  @Patch(':id/answer')
  @Roles(Role.ADMIN, Role.MANAGER)
  answer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RespondPickupRequestDto,
  ) {
    return this.pickupRequestsService.answerForCustomer(user, id, dto.approve, dto.collectedQuantities);
  }

  @Patch(':id/respond')
  @Roles(Role.CONSUMER)
  respond(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: RespondPickupRequestDto,
  ) {
    return this.pickupRequestsService.respond(
      user.agencyId as string,
      id,
      user.userId as string,
      dto.approve,
      dto.collectedQuantities,
    );
  }
}
