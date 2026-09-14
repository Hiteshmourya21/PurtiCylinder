import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { Plan, PlanDocument } from '../schemas/plan.schema';
import { UpsertPlanDto } from '../dto/upsert-plan.dto';
import { PlanRecord, PlanRepository } from './plan.repository';

@Injectable()
export class MongoosePlanRepository implements PlanRepository {
  constructor(
    @InjectModel(Plan.name) private readonly planModel: Model<PlanDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  findAll(opts?: { includeInactive?: boolean }): Promise<PlanRecord[]> {
    const filter = opts?.includeInactive ? {} : { isActive: true };
    return this.planModel.find(filter).lean();
  }

  findById(id: string): Promise<PlanRecord | null> {
    return this.planModel.findById(id).lean();
  }

  findDefault(): Promise<PlanRecord | null> {
    return this.planModel.findOne({ isDefault: true }).lean();
  }

  async create(data: UpsertPlanDto): Promise<PlanRecord> {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.PLAN);
    const created = await this.planModel.create({ _id, ...data });
    return created.toObject();
  }

  update(id: string, data: Partial<UpsertPlanDto>): Promise<PlanRecord | null> {
    return this.planModel.findByIdAndUpdate(id, data, { new: true }).lean();
  }

  setActive(id: string, isActive: boolean): Promise<PlanRecord | null> {
    return this.planModel.findByIdAndUpdate(id, { isActive }, { new: true }).lean();
  }
}
