import { TransactionContext } from '../../../common/persistence/transaction.interface';

export interface FactoryStockRepository {
  /** Empty when nothing was ever sent. */
  get(agencyId: string, ctx?: TransactionContext): Promise<Record<string, number>>;
  set(agencyId: string, quantities: Record<string, number>, ctx?: TransactionContext): Promise<void>;
}

export const FACTORY_STOCK_REPOSITORY = Symbol('FACTORY_STOCK_REPOSITORY');
