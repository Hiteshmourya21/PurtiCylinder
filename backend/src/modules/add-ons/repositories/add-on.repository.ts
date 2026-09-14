import { AddOn } from '../schemas/add-on.schema';
import { UpsertAddOnDto } from '../dto/upsert-add-on.dto';

export type AddOnRecord = AddOn & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface AddOnRepository {
  findAll(opts?: { includeInactive?: boolean }): Promise<AddOnRecord[]>;
  findById(id: string): Promise<AddOnRecord | null>;
  /** Generates its own _id internally — callers never see or supply one. */
  create(data: UpsertAddOnDto): Promise<AddOnRecord>;
  update(id: string, data: Partial<UpsertAddOnDto>): Promise<AddOnRecord | null>;
  setActive(id: string, isActive: boolean): Promise<AddOnRecord | null>;
}

export const ADD_ON_REPOSITORY = Symbol('ADD_ON_REPOSITORY');
