import { Module } from '@nestjs/common';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { LedgerModule } from '../ledger/ledger.module';
import { UsersModule } from '../users/users.module';
import { CustomerImportController } from './customer-import.controller';
import { CustomerImportService } from './customer-import.service';

@Module({
  imports: [UsersModule, LedgerModule, AgenciesModule, PersistenceModule],
  controllers: [CustomerImportController],
  providers: [CustomerImportService],
})
export class CustomerImportModule {}
