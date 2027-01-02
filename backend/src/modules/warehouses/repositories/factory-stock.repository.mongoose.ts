import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { unwrapSession } from '../../../common/persistence/mongoose/mongoose-transaction-context';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { FactoryStock, FactoryStockDocument } from '../schemas/factory-stock.schema';
import { FactoryStockRepository } from './factory-stock.repository';

@Injectable()
export class MongooseFactoryStockRepository implements FactoryStockRepository {
  constructor(@InjectModel(FactoryStock.name) private readonly model: Model<FactoryStockDocument>) {}

  async get(agencyId: string, ctx?: TransactionContext): Promise<Record<string, number>> {
    const row = await this.model
      .findById(agencyId)
      .session(unwrapSession(ctx) ?? null)
      .lean();
    return row?.quantities ?? {};
  }

  async set(agencyId: string, quantities: Record<string, number>, ctx?: TransactionContext): Promise<void> {
    await this.model.updateOne(
      { _id: agencyId },
      { $set: { agency: agencyId, quantities } },
      { upsert: true, session: unwrapSession(ctx) },
    );
  }
}
