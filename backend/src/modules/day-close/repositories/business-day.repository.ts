import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { BusinessDay } from '../schemas/business-day.schema';

export type BusinessDayRecord = BusinessDay;

export interface BusinessDayRepository {
  find(agencyId: string, date: string, ctx?: TransactionContext): Promise<BusinessDayRecord | null>;
  list(
    agencyId: string,
    opts: { page: number; limit: number },
  ): Promise<{ data: BusinessDayRecord[]; total: number }>;
  /** Adds one settled handover to the day's totals, creating the day if needed. */
  addHandover(
    agencyId: string,
    date: string,
    cash: { expected: number; counted: number },
    ctx: TransactionContext,
  ): Promise<void>;
  /** Null when the day is already closed. */
  close(
    agencyId: string,
    date: string,
    closedBy: string,
    ctx: TransactionContext,
  ): Promise<BusinessDayRecord | null>;
}

export const BUSINESS_DAY_REPOSITORY = Symbol('BUSINESS_DAY_REPOSITORY');
