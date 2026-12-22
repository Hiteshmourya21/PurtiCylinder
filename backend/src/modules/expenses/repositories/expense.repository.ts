import { Expense, ExpenseCategory } from '../schemas/expense.schema';

export interface ExpenseRecord extends Expense {
  createdAt?: Date;
}

export type CreateExpenseData = Omit<Expense, '_id'>;

export interface ExpenseRepository {
  create(data: CreateExpenseData): Promise<ExpenseRecord>;
  findById(id: string): Promise<ExpenseRecord | null>;
  delete(agencyId: string, id: string): Promise<void>;
  /** Newest day first. `from` is included, `before` is not (YYYY-MM-DD). */
  list(agencyId: string, from: string, before: string, limit: number): Promise<ExpenseRecord[]>;
  sumByCategory(
    agencyId: string,
    from: string,
    before: string,
  ): Promise<{ category: ExpenseCategory; amount: number; count: number }[]>;
}

export const EXPENSE_REPOSITORY = Symbol('EXPENSE_REPOSITORY');
