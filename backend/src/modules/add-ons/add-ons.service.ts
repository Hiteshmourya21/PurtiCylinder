import { Inject, Injectable } from '@nestjs/common';
import { NotFoundAppException } from '../../common/exceptions/app.exception';
import { UpsertAddOnDto } from './dto/upsert-add-on.dto';
import { ADD_ON_REPOSITORY, AddOnRepository } from './repositories/add-on.repository';

@Injectable()
export class AddOnsService {
  /** Goes up with each edit, so AgenciesService knows when its cached limits are old. */
  revision = 0;

  constructor(@Inject(ADD_ON_REPOSITORY) private readonly addOns: AddOnRepository) {}

  findAll(opts?: { includeInactive?: boolean }) {
    return this.addOns.findAll(opts);
  }

  async findById(id: string) {
    const addOn = await this.addOns.findById(id);
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    return addOn;
  }

  create(dto: UpsertAddOnDto) {
    return this.addOns.create(dto);
  }

  async update(id: string, dto: Partial<UpsertAddOnDto>) {
    const addOn = await this.addOns.update(id, dto);
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    this.revision += 1;
    return addOn;
  }

  /** Soft delete — deactivates so it can no longer be newly assigned; agencies already holding it are untouched. */
  async deactivate(id: string) {
    const addOn = await this.addOns.setActive(id, false);
    if (!addOn) throw new NotFoundAppException('ADDON_NOT_FOUND', 'Add-on not found.');
    this.revision += 1;
    return addOn;
  }
}
