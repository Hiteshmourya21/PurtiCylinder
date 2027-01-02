import { Module } from '@nestjs/common';
import { InventoryAdjustmentsModule } from '../inventory-adjustments/inventory-adjustments.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { CylinderStockController } from './cylinder-stock.controller';
import { CylinderStockService } from './cylinder-stock.service';

@Module({
  imports: [WarehousesModule, UsersModule, OrdersModule, InventoryAdjustmentsModule],
  controllers: [CylinderStockController],
  providers: [CylinderStockService],
})
export class CylinderStockModule {}
