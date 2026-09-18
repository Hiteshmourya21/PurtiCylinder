import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AttendanceRecord, AttendanceRecordSchema } from './schemas/attendance-record.schema';
import { Shift, ShiftSchema } from './schemas/shift.schema';
import { AgentActivityEvent, AgentActivityEventSchema } from './schemas/agent-activity-event.schema';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { AttendanceScheduler } from './attendance.scheduler';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { ATTENDANCE_RECORD_REPOSITORY } from './repositories/attendance-record.repository';
import { MongooseAttendanceRecordRepository } from './repositories/attendance-record.repository.mongoose';
import { SHIFT_REPOSITORY } from './repositories/shift.repository';
import { MongooseShiftRepository } from './repositories/shift.repository.mongoose';
import { AGENT_ACTIVITY_EVENT_REPOSITORY } from './repositories/agent-activity-event.repository';
import { MongooseAgentActivityEventRepository } from './repositories/agent-activity-event.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AttendanceRecord.name, schema: AttendanceRecordSchema },
      { name: Shift.name, schema: ShiftSchema },
      { name: AgentActivityEvent.name, schema: AgentActivityEventSchema },
    ]),
    AgenciesModule,
    UsersModule,
    IdentifiersModule,
  ],
  controllers: [AttendanceController],
  providers: [
    AttendanceService,
    AttendanceScheduler,
    { provide: ATTENDANCE_RECORD_REPOSITORY, useClass: MongooseAttendanceRecordRepository },
    { provide: SHIFT_REPOSITORY, useClass: MongooseShiftRepository },
    { provide: AGENT_ACTIVITY_EVENT_REPOSITORY, useClass: MongooseAgentActivityEventRepository },
  ],
  exports: [AttendanceService],
})
export class AttendanceModule {}
