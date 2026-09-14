import { ClientSession } from 'mongoose';
import { TransactionContext } from '../transaction.interface';

export class MongooseTransactionContext implements TransactionContext {
  constructor(public readonly session: ClientSession) {}
}

// The only place outside MongooseUnitOfWork allowed to reach for a raw
// ClientSession — every Mongoose repository implementation calls this to
// unwrap an optional ctx before passing it to a Mongoose query/create call.
export function unwrapSession(ctx?: TransactionContext): ClientSession | undefined {
  return ctx instanceof MongooseTransactionContext ? ctx.session : undefined;
}
