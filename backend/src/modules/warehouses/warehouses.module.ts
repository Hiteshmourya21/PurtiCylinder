import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Warehouse, WarehouseSchema } from './schemas/warehouse.schema';
import { FactoryMovement, FactoryMovementSchema } from './schemas/factory-movement.schema';
import { WarehousesService } from './warehouses.service';
import { WarehousesController } from './warehouses.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Warehouse.name, schema: WarehouseSchema },
      { name: FactoryMovement.name, schema: FactoryMovementSchema },
    ]),
    AgenciesModule,
    IdentifiersModule,
  ],
  controllers: [WarehousesController],
  providers: [WarehousesService],
  exports: [WarehousesService],
})
export class WarehousesModule {}
