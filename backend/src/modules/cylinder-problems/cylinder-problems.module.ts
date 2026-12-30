import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { LedgerModule } from '../ledger/ledger.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { CylinderProblemsController } from './cylinder-problems.controller';
import { CylinderProblemsService } from './cylinder-problems.service';
import { CYLINDER_PROBLEM_REPOSITORY } from './repositories/cylinder-problem.repository';
import { MongooseCylinderProblemRepository } from './repositories/cylinder-problem.repository.mongoose';
import { CylinderProblem, CylinderProblemSchema } from './schemas/cylinder-problem.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: CylinderProblem.name, schema: CylinderProblemSchema }]),
    IdentifiersModule,
    PersistenceModule,
    AgenciesModule,
    UsersModule,
    OrdersModule,
    WarehousesModule,
    LedgerModule,
    NotificationsModule,
  ],
  controllers: [CylinderProblemsController],
  providers: [
    CylinderProblemsService,
    { provide: CYLINDER_PROBLEM_REPOSITORY, useClass: MongooseCylinderProblemRepository },
  ],
  exports: [CylinderProblemsService],
})
export class CylinderProblemsModule {}
