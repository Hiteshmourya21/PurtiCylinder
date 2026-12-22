import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ENTITY_CODES } from '../../../common/identifiers/id-format.util';
import { IdGeneratorService } from '../../../common/identifiers/id-generator.service';
import { Expense, ExpenseCategory, ExpenseDocument } from '../schemas/expense.schema';
import { CreateExpenseData, ExpenseRecord, ExpenseRepository } from './expense.repository';

@Injectable()
export class MongooseExpenseRepository implements ExpenseRepository {
  constructor(
    @InjectModel(Expense.name) private readonly model: Model<ExpenseDocument>,
    private readonly idGenerator: IdGeneratorService,
  ) {}

  async create(data: CreateExpenseData): Promise<ExpenseRecord> {
    const _id = await this.idGenerator.generateId(ENTITY_CODES.EXPENSE, data.agency);
    return (await this.model.create({ _id, ...data })).toObject();
  }

  findById(id: string): Promise<ExpenseRecord | null> {
    return this.model.findById(id).lean();
  }

  async delete(agencyId: string, id: string): Promise<void> {
    await this.model.deleteOne({ _id: id, agency: agencyId });
  }

  list(agencyId: string, from: string, before: string, limit: number): Promise<ExpenseRecord[]> {
    return this.model
      .find({ agency: agencyId, date: { $gte: from, $lt: before } })
      .sort({ date: -1, createdAt: -1 })
      .limit(limit)
      .lean();
  }

  sumByCategory(agencyId: string, from: string, before: string) {
    return this.model.aggregate<{ category: ExpenseCategory; amount: number; count: number }>([
      { $match: { agency: agencyId, date: { $gte: from, $lt: before } } },
      { $group: { _id: '$category', amount: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $project: { _id: 0, category: '$_id', amount: 1, count: 1 } },
      { $sort: { amount: -1 } },
    ]);
  }
}
