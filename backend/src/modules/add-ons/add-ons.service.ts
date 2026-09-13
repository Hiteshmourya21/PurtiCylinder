import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { NotFoundAppException } from '../../common/exceptions/app.exception';
import { AddOn, AddOnDocument } from './schemas/add-on.schema';
import { UpsertAddOnDto } from './dto/upsert-add-on.dto';

@Injectable()
export class AddOnsService {
  constructor(@InjectModel(AddOn.name) private readonly addOnModel: Model<AddOnDocument>) {}

  findAll(opts?: { includeInactive?: boolean }) {
    const filter = opts?.includeInactive ? {} : { isActive: true };
    return this.addOnModel.find(filter).lean();
  }

  async findById(id: string) {
    const addOn = await this.addOnModel.findById(id).lean();
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    return addOn;
  }

  create(dto: UpsertAddOnDto) {
    return this.addOnModel.create(dto);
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
