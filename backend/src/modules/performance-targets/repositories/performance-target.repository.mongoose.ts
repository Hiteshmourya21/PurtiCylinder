import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { PerformanceTarget, PerformanceTargetDocument } from '../schemas/performance-target.schema';
import {
  CreatePerformanceTargetData,
  PerformanceTargetRecord,
  PerformanceTargetRepository,
} from './performance-target.repository';

@Injectable()
export class MongoosePerformanceTargetRepository implements PerformanceTargetRepository {
  constructor(
    @InjectModel(PerformanceTarget.name) private readonly model: Model<PerformanceTargetDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreatePerformanceTargetData): Promise<PerformanceTargetRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.PERFORMANCE_TARGET, data.agencyId);
    const created = await this.model.create({
      _id,
      agency: data.agencyId,
      user: data.userId,
      metricKey: data.metricKey,
      period: data.period,
      targetValue: data.targetValue,
      periodStart: data.periodStart,
      periodEnd: data.periodEnd,
    });
    return created.toObject();
  }

  findById(id: string): Promise<PerformanceTargetRecord | null> {
    return this.model.findById(id).lean();
  }

  listForUser(agencyId: string, userId: string): Promise<PerformanceTargetRecord[]> {
    return this.model.find({ agency: agencyId, user: userId }).sort({ periodStart: -1 }).lean();
  }

  async delete(id: string): Promise<void> {
    await this.model.findByIdAndDelete(id);
  }
}
