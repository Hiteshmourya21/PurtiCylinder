import { Module } from '@nestjs/common';
import { UNIT_OF_WORK } from './transaction.interface';
import { MongooseUnitOfWork } from './mongoose/mongoose-unit-of-work';

// Imported by every module that needs UNIT_OF_WORK or (transitively, via its
// own repository providers) a TransactionContext. Swapping database
// providers means swapping this one binding, not touching any service.
@Module({
  providers: [{ provide: UNIT_OF_WORK, useClass: MongooseUnitOfWork }],
  exports: [UNIT_OF_WORK],
})
export class PersistenceModule {}
