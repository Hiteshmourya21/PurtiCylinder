import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { AddOn, AddOnDocument } from '../schemas/add-on.schema';
import { UpsertAddOnDto } from '../dto/upsert-add-on.dto';
import { AddOnRecord, AddOnRepository } from './add-on.repository';

@Injectable()
export class MongooseAddOnRepository implements AddOnRepository {
  constructor(
    @InjectModel(AddOn.name) private readonly addOnModel: Model<AddOnDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  findAll(opts?: { includeInactive?: boolean }): Promise<AddOnRecord[]> {
    const filter = opts?.includeInactive ? {} : { isActive: true };
    return this.addOnModel.find(filter).lean();
  }

  findById(id: string): Promise<AddOnRecord | null> {
    return this.addOnModel.findById(id).lean();
  }

  async create(data: UpsertAddOnDto): Promise<AddOnRecord> {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.ADD_ON);
    const created = await this.addOnModel.create({ _id, ...data });
    return created.toObject();
  }

  update(id: string, data: Partial<UpsertAddOnDto>): Promise<AddOnRecord | null> {
    return this.addOnModel.findByIdAndUpdate(id, data, { new: true }).lean();
  }

  setActive(id: string, isActive: boolean): Promise<AddOnRecord | null> {
    return this.addOnModel.findByIdAndUpdate(id, { isActive }, { new: true }).lean();
  }
}
