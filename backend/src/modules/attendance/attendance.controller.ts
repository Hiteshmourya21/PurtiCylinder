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
import { LogActivityEventsDto } from './dto/log-activity-events.dto';
import { CorrectAttendanceDto } from './dto/correct-attendance.dto';

// Managing Pro — delivery-agent attendance (multi-session, see
// attendance-record.schema.ts), shifts, and app/navigation activity
// evidence, plus the admin-facing history/timeline/calendar/correction
// views. See superpower/2026-09-18-*-attendance-sessions.md.
@ApiTags('attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // Called once per app open (DeliveryShell's mount effect) — idempotent,
  // only ever starts the day's first session. Never shown as a "Clock In"
  // button; see §3/§4 of the attendance redesign.
  @Post('auto-clock-in')
  @Roles(Role.DELIVERY_AGENT)
  autoClockIn(@CurrentUser() user: AuthenticatedUser, @Body() dto: ClockPunchDto) {
    const location = dto.lat != null && dto.lng != null ? { lat: dto.lat, lng: dto.lng } : null;
    return this.attendanceService.autoClockIn(user.agencyId as string, user.userId as string, location);
  }

  // Explicit — only reachable after a manual clock-out (the UI hides this
  // otherwise, and the day's first session never needs it).
  @Post('clock-in')
  @Roles(Role.DELIVERY_AGENT)
  clockIn(@CurrentUser() user: AuthenticatedUser, @Body() dto: ClockPunchDto) {
    const location = dto.lat != null && dto.lng != null ? { lat: dto.lat, lng: dto.lng } : null;
    return this.attendanceService.manualClockIn(user.agencyId as string, user.userId as string, location);
  }

  @Post('clock-out')
  @Roles(Role.DELIVERY_AGENT)
  clockOut(@CurrentUser() user: AuthenticatedUser, @Body() dto: ClockPunchDto) {
    const location = dto.lat != null && dto.lng != null ? { lat: dto.lat, lng: dto.lng } : null;
    return this.attendanceService.manualClockOut(user.agencyId as string, user.userId as string, location);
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

  // Best-effort telemetry from the delivery agent's own device — app
  // foreground/background (relayed from the RN shell's AppState bridge)
  // and Navigate-button taps. Never blocks/errors on a disabled add-on.
  @Post('activity-events')
  @Roles(Role.DELIVERY_AGENT)
  logActivityEvents(@CurrentUser() user: AuthenticatedUser, @Body() dto: LogActivityEventsDto) {
    return this.attendanceService.logActivityEvents(
      user.agencyId as string,
      user.userId as string,
      dto.events,
    );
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

  @Get('agents/:userId/timeline')
  @Roles(Role.ADMIN)
  activityTimeline(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
    @Query('date') date?: string,
  ) {
    return this.attendanceService.getActivityTimeline(
      user.agencyId as string,
      userId,
      date ? new Date(date) : new Date(),
    );
  }

  @Get('agents/:userId/calendar')
  @Roles(Role.ADMIN)
  calendar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.attendanceService.getCalendar(user.agencyId as string, userId, new Date(from), new Date(to));
  }

  @Patch(':id/correct')
  @Roles(Role.ADMIN)
  correctRecord(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CorrectAttendanceDto,
  ) {
    const sessions = dto.sessions?.map((s) => ({
      clockInAt: new Date(s.clockInAt),
      clockInLocation: null,
      clockOutAt: s.clockOutAt ? new Date(s.clockOutAt) : null,
      clockOutLocation: null,
      source: 'manual' as const,
      clockOutReason: s.clockOutAt ? ('manual' as const) : null,
    }));
    return this.attendanceService.correctRecord(
      user.agencyId as string,
      id,
      user.userId as string,
      { sessions, status: dto.status },
      dto.reason,
    );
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

  @Patch('shifts/:id')
  @Roles(Role.ADMIN)
  setShiftActive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('isActive') isActive: boolean,
  ) {
    return this.attendanceService.setShiftActive(user.agencyId as string, id, isActive);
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
