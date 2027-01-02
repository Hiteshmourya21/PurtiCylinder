import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LedgerEntry, LedgerEntrySchema } from './schemas/ledger-entry.schema';
import { LedgerService } from './ledger.service';
import { LedgerController } from './ledger.controller';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { UsersModule } from '../users/users.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LEDGER_REPOSITORY } from './repositories/ledger.repository';
import { MongooseLedgerRepository } from './repositories/ledger.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: LedgerEntry.name, schema: LedgerEntrySchema }]),
    IdentifiersModule,
    PersistenceModule,
    UsersModule,
    AgenciesModule,
    NotificationsModule,
  ],
  controllers: [LedgerController],
  providers: [LedgerService, { provide: LEDGER_REPOSITORY, useClass: MongooseLedgerRepository }],
  exports: [LedgerService],
})
export class LedgerModule {}
