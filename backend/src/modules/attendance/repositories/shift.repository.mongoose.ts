import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { Shift, ShiftDocument } from '../schemas/shift.schema';
import { CreateShiftData, ShiftRecord, ShiftRepository } from './shift.repository';

@Injectable()
export class MongooseShiftRepository implements ShiftRepository {
  constructor(
    @InjectModel(Shift.name) private readonly model: Model<ShiftDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateShiftData): Promise<ShiftRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.SHIFT, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      name: data.name,
      startTime: data.startTime,
      endTime: data.endTime,
      graceMinutes: data.graceMinutes,
    });
    return created.toObject();
  }

  findById(id: string): Promise<ShiftRecord | null> {
    return this.model.findById(id).lean();
  }

  listByAgency(agencyId: string): Promise<ShiftRecord[]> {
    return this.model.find({ agency: agencyId }).sort({ startTime: 1 }).lean();
  }

  async setActive(id: string, isActive: boolean): Promise<ShiftRecord> {
    const updated = await this.model.findByIdAndUpdate(id, { isActive }, { new: true }).lean();
    return updated!;
  }

  async delete(id: string): Promise<void> {
    await this.model.findByIdAndDelete(id);
  }
}
