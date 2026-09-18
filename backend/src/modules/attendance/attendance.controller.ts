import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AttendanceService } from './attendance.service';
import { ClockPunchDto } from './dto/clock-punch.dto';
import { CreateShiftDto } from './dto/create-shift.dto';
import { MarkLeaveDto } from './dto/mark-leave.dto';

// Managing Pro — delivery-agent clock-in/out and its admin-facing history.
@ApiTags('attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('clock-in')
  @Roles(Role.DELIVERY_AGENT)
  clockIn(@CurrentUser() user: AuthenticatedUser, @Body() dto: ClockPunchDto) {
    const location = dto.lat != null && dto.lng != null ? { lat: dto.lat, lng: dto.lng } : null;
    return this.attendanceService.clockIn(user.agencyId as string, user.userId as string, location);
  }

  @Post('clock-out')
  @Roles(Role.DELIVERY_AGENT)
  clockOut(@CurrentUser() user: AuthenticatedUser, @Body() dto: ClockPunchDto) {
    const location = dto.lat != null && dto.lng != null ? { lat: dto.lat, lng: dto.lng } : null;
    return this.attendanceService.clockOut(user.agencyId as string, user.userId as string, location);
  }

  @Get('status')
  @Roles(Role.DELIVERY_AGENT)
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.attendanceService.getStatus(user.agencyId as string, user.userId as string);
  }

  @Get('me')
  @Roles(Role.DELIVERY_AGENT)
  me(@CurrentUser() user: AuthenticatedUser, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.attendanceService.listForUser(user.agencyId as string, user.userId as string, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get()
  @Roles(Role.ADMIN)
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('userId') userId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.attendanceService.listForAgency(user.agencyId as string, {
      userId,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('leave')
  @Roles(Role.ADMIN)
  markLeave(@CurrentUser() user: AuthenticatedUser, @Body() dto: MarkLeaveDto) {
    return this.attendanceService.markLeave(user.agencyId as string, dto.userId, new Date(dto.date));
  }

  @Post('shifts')
  @Roles(Role.ADMIN)
  createShift(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateShiftDto) {
    return this.attendanceService.createShift(user.agencyId as string, dto);
  }

  @Get('shifts')
  @Roles(Role.ADMIN)
  listShifts(@CurrentUser() user: AuthenticatedUser) {
    return this.attendanceService.listShifts(user.agencyId as string);
  }

  @Delete('shifts/:id')
  @Roles(Role.ADMIN)
  deleteShift(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.attendanceService.deleteShift(user.agencyId as string, id);
  }

  @Patch('agents/:userId/shift')
  @Roles(Role.ADMIN)
  assignShift(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
    @Body('shiftId') shiftId: string | null,
  ) {
    return this.attendanceService.assignShift(user.agencyId as string, userId, shiftId ?? null);
  }
}
