import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { BusinessDay, BusinessDayDocument } from '../schemas/business-day.schema';
import { BusinessDayRecord, BusinessDayRepository } from './business-day.repository';

const idOf = (agencyId: string, date: string) => `${agencyId}-${date}`;

@Injectable()
export class MongooseBusinessDayRepository implements BusinessDayRepository {
  constructor(@InjectModel(BusinessDay.name) private readonly model: Model<BusinessDayDocument>) {}

  find(agencyId: string, date: string, ctx?: TransactionContext): Promise<BusinessDayRecord | null> {
    return this.model
      .findById(idOf(agencyId, date))
      .session(unwrapSession(ctx) ?? null)
      .lean();
  }

  async list(agencyId: string, { page, limit }: { page: number; limit: number }) {
    const [data, total] = await Promise.all([
      this.model
        .find({ agency: agencyId })
        .sort({ date: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.model.countDocuments({ agency: agencyId }),
    ]);
    return { data, total };
  }

  async addHandover(
    agencyId: string,
    date: string,
    cash: { expected: number; counted: number },
    ctx: TransactionContext,
  ): Promise<void> {
    await this.model.updateOne(
      { _id: idOf(agencyId, date) },
      {
        $inc: { handovers: 1, expectedCash: cash.expected, countedCash: cash.counted },
        $setOnInsert: { agency: agencyId, date },
      },
      { upsert: true, session: unwrapSession(ctx) },
    );
  }

  async close(
    agencyId: string,
    date: string,
    closedBy: string,
    ctx: TransactionContext,
  ): Promise<BusinessDayRecord | null> {
    const session = unwrapSession(ctx);
    // A day without any handover has no document yet.
    await this.model.updateOne(
      { _id: idOf(agencyId, date) },
      { $setOnInsert: { agency: agencyId, date } },
      { upsert: true, session },
    );
    return this.model
      .findOneAndUpdate(
        { _id: idOf(agencyId, date), closedAt: null },
        { $set: { closedBy, closedAt: new Date() } },
        { new: true, session },
      )
      .lean();
  }
}
