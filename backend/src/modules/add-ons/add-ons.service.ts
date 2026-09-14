import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotFoundAppException } from '../../common/exceptions/app.exception';
import { IdGeneratorService } from '../../common/identifiers/id-generator.service';
import { ENTITY_CODES } from '../../common/identifiers/id-format.util';
import { AddOn, AddOnDocument } from './schemas/add-on.schema';
import { UpsertAddOnDto } from './dto/upsert-add-on.dto';

@Injectable()
export class AddOnsService {
  constructor(
    @InjectModel(AddOn.name) private readonly addOnModel: Model<AddOnDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  findAll(opts?: { includeInactive?: boolean }) {
    const filter = opts?.includeInactive ? {} : { isActive: true };
    return this.addOnModel.find(filter).lean();
  }

  async findById(id: string) {
    const addOn = await this.addOnModel.findById(id).lean();
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    return addOn;
  }

  async create(dto: UpsertAddOnDto) {
    const _id = await this.idGenerator.generatePlatformId(ENTITY_CODES.ADD_ON);
    return this.addOnModel.create({ _id, ...dto });
  }

  async update(id: string, dto: Partial<UpsertAddOnDto>) {
    const addOn = await this.addOnModel.findByIdAndUpdate(id, dto, { new: true });
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    return addOn;
  }

  /** Soft delete — deactivates so it can no longer be newly assigned; agencies already holding it are untouched. */
  async deactivate(id: string) {
    const addOn = await this.addOnModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    return addOn;
  }
}
