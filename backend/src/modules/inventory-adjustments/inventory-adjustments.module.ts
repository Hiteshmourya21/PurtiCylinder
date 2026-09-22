import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InventoryAdjustment, InventoryAdjustmentSchema } from './schemas/inventory-adjustment.schema';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { PersistenceModule } from '../../common/persistence/persistence.module';
import { INVENTORY_ADJUSTMENT_REPOSITORY } from './repositories/inventory-adjustment.repository';
import { MongooseInventoryAdjustmentRepository } from './repositories/inventory-adjustment.repository.mongoose';
import { InventoryAdjustmentsService } from './inventory-adjustments.service';
import { InventoryAdjustmentsController } from './inventory-adjustments.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: InventoryAdjustment.name, schema: InventoryAdjustmentSchema }]),
    AgenciesModule,
    UsersModule,
    WarehousesModule,
    IdentifiersModule,
    PersistenceModule,
  ],
  controllers: [InventoryAdjustmentsController],
  providers: [
    InventoryAdjustmentsService,
    { provide: INVENTORY_ADJUSTMENT_REPOSITORY, useClass: MongooseInventoryAdjustmentRepository },
  ],
  exports: [InventoryAdjustmentsService],
})
export class InventoryAdjustmentsModule {}
