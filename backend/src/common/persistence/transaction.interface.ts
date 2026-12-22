// An opaque token services pass around without knowing what's inside — the
// DB-agnostic replacement for Mongoose's ClientSession. Only a repository's
// own Mongoose implementation is allowed to unwrap it back into a real
// session (see mongoose/mongoose-transaction-context.ts's unwrapSession()).
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface TransactionContext {}

// Replaces the connection.startSession()/session.withTransaction()/
// session.endSession() boilerplate that used to be duplicated across
// auth.service.ts, orders.service.ts, and ledger.service.ts.
export interface UnitOfWork {
  runInTransaction<T>(work: (ctx: TransactionContext) => Promise<T>): Promise<T>;
}

export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
