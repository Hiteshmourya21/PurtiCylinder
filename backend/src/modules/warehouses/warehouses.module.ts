import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Warehouse, WarehouseSchema } from './schemas/warehouse.schema';
import { FactoryMovement, FactoryMovementSchema } from './schemas/factory-movement.schema';
import { WarehousesService } from './warehouses.service';
import { WarehousesController } from './warehouses.controller';
import { AgenciesModule } from '../agencies/agencies.module';
import { UsersModule } from '../users/users.module';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { WAREHOUSE_REPOSITORY } from './repositories/warehouse.repository';
import { MongooseWarehouseRepository } from './repositories/warehouse.repository.mongoose';
import { FACTORY_MOVEMENT_REPOSITORY } from './repositories/factory-movement.repository';
import { MongooseFactoryMovementRepository } from './repositories/factory-movement.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Warehouse.name, schema: WarehouseSchema },
      { name: FactoryMovement.name, schema: FactoryMovementSchema },
    ]),
    AgenciesModule,
    UsersModule,
    IdentifiersModule,
  ],
  controllers: [WarehousesController],
  providers: [
    WarehousesService,
    { provide: WAREHOUSE_REPOSITORY, useClass: MongooseWarehouseRepository },
    { provide: FACTORY_MOVEMENT_REPOSITORY, useClass: MongooseFactoryMovementRepository },
  ],
  exports: [WarehousesService],
})
export class WarehousesModule {}
