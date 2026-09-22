import { Module } from '@nestjs/common';
import { ManagerActionsModule } from '../manager-actions/manager-actions.module';
import { UsersModule } from '../users/users.module';
import { OrdersModule } from '../orders/orders.module';
import { WarehousesModule } from '../warehouses/warehouses.module';
import { InventoryAdjustmentsModule } from '../inventory-adjustments/inventory-adjustments.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ManagerApprovalsService } from './manager-approvals.service';
import { ManagerApprovalsController } from './manager-approvals.controller';

// The only module that depends on all of Orders/Warehouses/
// InventoryAdjustments/Users AND ManagerActions at once — see
// ManagerApprovalsService's own comment on why the replay logic has to live
// here rather than in ManagerActionsModule (which every one of those four
// already depends on, to enqueue — the reverse dependency would cycle).
// NotificationsModule is safe to import here specifically (unlike from
// ManagerActionsModule/UsersModule) because nothing this module depends on
// imports ManagerApprovalsModule back — see PendingManagerActionsService's
// comment for the cycle this avoids.
@Module({
  imports: [
    ManagerActionsModule,
    UsersModule,
    OrdersModule,
    WarehousesModule,
    InventoryAdjustmentsModule,
    NotificationsModule,
  ],
  controllers: [ManagerApprovalsController],
  providers: [ManagerApprovalsService],
})
export class ManagerApprovalsModule {}
