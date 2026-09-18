import { Shift } from '../schemas/shift.schema';

export type ShiftRecord = Shift & { _id: string; createdAt?: Date; updatedAt?: Date };

export interface CreateShiftData {
  agencyId: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
}

export interface ShiftRepository {
  create(data: CreateShiftData): Promise<ShiftRecord>;
  findById(id: string): Promise<ShiftRecord | null>;
  listByAgency(agencyId: string): Promise<ShiftRecord[]>;
  setActive(id: string, isActive: boolean): Promise<ShiftRecord>;
  delete(id: string): Promise<void>;
}

export const SHIFT_REPOSITORY = Symbol('SHIFT_REPOSITORY');
