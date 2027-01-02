import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { DayCloseService } from './day-close.service';
import { CloseDayDto, ListDaysDto, ListHandoversDto } from './dto/day-close.dto';
import { SettleHandoverDto } from './dto/settle-handover.dto';
import { SubmitHandoverDto } from './dto/submit-handover.dto';

// On every plan. Owner only: managers don't see the agency's cash.
@ApiTags('day-close')
@ApiBearerAuth()
@Controller('day-close')
export class DayCloseController {
  constructor(private readonly dayClose: DayCloseService) {}

  @Get()
  @Roles(Role.ADMIN)
  today(@CurrentUser() user: AuthenticatedUser) {
    return this.dayClose.getToday(user.agencyId as string);
  }

  @Post('settle')
  @Roles(Role.ADMIN)
  settle(@CurrentUser() user: AuthenticatedUser, @Body() dto: SettleHandoverDto) {
    return this.dayClose.settle(user.agencyId as string, user.userId as string, dto);
  }

  @Post('close')
  @Roles(Role.ADMIN)
  close(@CurrentUser() user: AuthenticatedUser, @Body() dto: CloseDayDto) {
    return this.dayClose.closeDay(user.agencyId as string, user.userId as string, dto.date);
  }

  @Get('days')
  @Roles(Role.ADMIN)
  days(@CurrentUser() user: AuthenticatedUser, @Query() query: ListDaysDto) {
    return this.dayClose.listDays(user.agencyId as string, query.page, query.limit);
  }

  @Get('handovers')
  @Roles(Role.ADMIN)
  handovers(@CurrentUser() user: AuthenticatedUser, @Query() query: ListHandoversDto) {
    return this.dayClose.listHandovers(user.agencyId as string, query);
  }

  @Get('mine')
  @Roles(Role.DELIVERY_AGENT)
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.dayClose.getMine(user.agencyId as string, user.userId as string);
  }

  @Post('mine')
  @Roles(Role.DELIVERY_AGENT)
  submit(@CurrentUser() user: AuthenticatedUser, @Body() dto: SubmitHandoverDto) {
    return this.dayClose.submit(user.agencyId as string, user.userId as string, dto.amount);
  }
}
