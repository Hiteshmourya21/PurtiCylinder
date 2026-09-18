import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { AttendanceRecord, AttendanceRecordDocument } from '../schemas/attendance-record.schema';
import {
  AttendanceRecordFilters,
  AttendanceRecordRecord,
  AttendanceRecordRepository,
  AttendanceRecordWithUser,
  CloseAttendanceRecordData,
  CreateAttendanceRecordData,
  CreateStatusOnlyRecordData,
} from './attendance-record.repository';

@Injectable()
export class MongooseAttendanceRecordRepository implements AttendanceRecordRepository {
  constructor(
    @InjectModel(AttendanceRecord.name) private readonly model: Model<AttendanceRecordDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async clockIn(data: CreateAttendanceRecordData): Promise<AttendanceRecordRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ATTENDANCE_RECORD, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      user: data.userId,
      clockInAt: data.clockInAt,
      clockInLocation: data.clockInLocation,
      status: data.status,
    });
    return created.toObject();
  }

  findForDay(
    agencyId: string,
    userId: string,
    dayStart: Date,
    dayEnd: Date,
  ): Promise<AttendanceRecordRecord | null> {
    return this.model
      .findOne({ agency: agencyId, user: userId, clockInAt: { $gte: dayStart, $lt: dayEnd } })
      .lean();
  }

  async createStatusOnlyRecord(data: CreateStatusOnlyRecordData): Promise<AttendanceRecordRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.ATTENDANCE_RECORD, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      user: data.userId,
      clockInAt: data.date,
      clockInLocation: null,
      status: data.status,
    });
    return created.toObject();
  }

  clockOut(id: string, data: CloseAttendanceRecordData): Promise<AttendanceRecordRecord | null> {
    return this.model
      .findByIdAndUpdate(
        id,
        {
          $set: {
            clockOutAt: data.clockOutAt,
            clockOutLocation: data.clockOutLocation,
            workingMinutes: data.workingMinutes,
          },
        },
        { new: true },
      )
      .lean();
  }

  findOpenForUser(agencyId: string, userId: string): Promise<AttendanceRecordRecord | null> {
    return this.model.findOne({ agency: agencyId, user: userId, clockOutAt: null }).lean();
  }

  async listForUser(
    agencyId: string,
    userId: string,
    opts: { page: number; limit: number },
  ): Promise<{ data: AttendanceRecordRecord[]; total: number }> {
    const filter = { agency: agencyId, user: userId };
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ clockInAt: -1 })
        .skip((opts.page - 1) * opts.limit)
        .limit(opts.limit)
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data, total };
  }

  async listForAgency(
    agencyId: string,
    filters: AttendanceRecordFilters,
  ): Promise<{ data: AttendanceRecordWithUser[]; total: number }> {
    const filter: Record<string, unknown> = { agency: agencyId };
    if (filters.userId) filter.user = filters.userId;
    if (filters.from || filters.to) {
      filter.clockInAt = {
        ...(filters.from ? { $gte: filters.from } : {}),
        ...(filters.to ? { $lt: filters.to } : {}),
      };
    }
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const [data, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ clockInAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('user', 'name phone')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { data: data as unknown as AttendanceRecordWithUser[], total };
  }
}
