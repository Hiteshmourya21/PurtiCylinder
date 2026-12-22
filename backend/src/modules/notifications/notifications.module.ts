import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Notification, NotificationSchema } from './schemas/notification.schema';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { IdentifiersModule } from '../../common/identifiers/identifiers.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { PushModule } from '../../common/push/push.module';
import { AgenciesModule } from '../agencies/agencies.module';
import { NOTIFICATION_REPOSITORY } from './repositories/notification.repository';
import { MongooseNotificationRepository } from './repositories/notification.repository.mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Notification.name, schema: NotificationSchema }]),
    IdentifiersModule,
    RealtimeModule,
    PushModule,
    AgenciesModule,
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    { provide: NOTIFICATION_REPOSITORY, useClass: MongooseNotificationRepository },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
