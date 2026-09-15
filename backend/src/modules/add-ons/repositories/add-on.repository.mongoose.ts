import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { AddOn, AddOnDocument } from '../schemas/add-on.schema';
import { UpsertAddOnDto } from '../dto/upsert-add-on.dto';
import { AddOnRecord, AddOnRepository } from './add-on.repository';

// A document written before bundling existed has only the legacy singular
// `feature` field — `features` is genuinely absent (Mongoose schema
// defaults don't retroactively apply to existing rows on read). Normalize
// once, here, so every caller of this repository always sees a consistent
// `features: string[]`, matching what a `create`/`update` through the
// current DTO already writes. This mirrors (but is independent of)
// AgenciesService's own fallback, which reads the same collection via
// `.populate()` — a path that bypasses this repository entirely.
function normalize(record: AddOnRecord): AddOnRecord {
  if (record.features?.length) return record;
  return { ...record, features: record.feature ? [record.feature] : [] };
}

@Injectable()
export class MongooseAddOnRepository implements AddOnRepository {
  constructor(
    @InjectModel(AddOn.name) private readonly addOnModel: Model<AddOnDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async findAll(opts?: { includeInactive?: boolean }): Promise<AddOnRecord[]> {
    const filter = opts?.includeInactive ? {} : { isActive: true };
    const records = await this.addOnModel.find(filter).lean();
    return records.map(normalize);
  }

  async findById(id: string): Promise<AddOnRecord | null> {
    const record = await this.addOnModel.findById(id).lean();
    return record ? normalize(record) : null;
  }

  async create(data: UpsertAddOnDto): Promise<AddOnRecord> {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.ADD_ON);
    const created = await this.addOnModel.create({ _id, ...data });
    return normalize(created.toObject());
  }

  async update(id: string, data: Partial<UpsertAddOnDto>): Promise<AddOnRecord | null> {
    const record = await this.addOnModel.findByIdAndUpdate(id, data, { new: true }).lean();
    return record ? normalize(record) : null;
  }

  async setActive(id: string, isActive: boolean): Promise<AddOnRecord | null> {
    const record = await this.addOnModel.findByIdAndUpdate(id, { isActive }, { new: true }).lean();
    return record ? normalize(record) : null;
  }
}
