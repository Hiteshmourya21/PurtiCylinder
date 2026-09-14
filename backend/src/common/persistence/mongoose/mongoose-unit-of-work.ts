import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { UnitOfWork } from '../transaction.interface';
import { MongooseTransactionContext } from './mongoose-transaction-context';

@Injectable()
export class MongooseUnitOfWork implements UnitOfWork {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async runInTransaction<T>(work: (ctx: MongooseTransactionContext) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result: T;
      await session.withTransaction(async () => {
        result = await work(new MongooseTransactionContext(session));
      });
      return result!;
    } finally {
      await session.endSession();
    }
  }
}
