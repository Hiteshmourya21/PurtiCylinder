import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AttendanceRecord, AttendanceRecordSchema } from './schemas/attendance-record.schema';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { ATTENDANCE_RECORD_REPOSITORY } from './repositories/attendance-record.repository';
import { MongooseAttendanceRecordRepository } from './repositories/attendance-record.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: AttendanceRecord.name, schema: AttendanceRecordSchema }]),
    AgenciesModule,
    IdentifiersModule,
  ],
  controllers: [AttendanceController],
  providers: [
    AttendanceService,
    { provide: ATTENDANCE_RECORD_REPOSITORY, useClass: MongooseAttendanceRecordRepository },
  ],
  exports: [AttendanceService],
})
export class AttendanceModule {}
