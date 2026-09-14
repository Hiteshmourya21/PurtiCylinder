import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LedgerEntry, LedgerEntrySchema } from './schemas/ledger-entry.schema';
import { User, UserSchema } from '../users/schemas/user.schema';
import { LedgerService } from './ledger.service';
import { LedgerController } from './ledger.controller';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: LedgerEntry.name, schema: LedgerEntrySchema },
      { name: User.name, schema: UserSchema },
    ]),
    IdentifiersModule,
  ],
  controllers: [LedgerController],
  providers: [LedgerService],
  exports: [LedgerService],
})
export class LedgerModule {}
