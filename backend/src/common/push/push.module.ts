import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { UsersModule } from '../../modules/users/users.module';
import { PUSH_PROVIDER } from './push.interface';
import { FcmPushProvider } from './providers/fcm-push.provider';
import { NoopPushProvider } from './providers/noop-push.provider';
import { PushService } from './push.service';

@Module({
  imports: [ConfigModule, UsersModule],
  providers: [
    {
      provide: PUSH_PROVIDER,
      inject: [ConfigService],
      // No FIREBASE_SERVICE_ACCOUNT_JSON configured -> noop, same "safe
      // default on a fresh checkout" role ConsoleMailProvider plays for mail.
      useFactory: (configService: ConfigService) => {
        const serviceAccountPath = configService.get<string>('firebase.serviceAccountJson');
        return serviceAccountPath ? new FcmPushProvider(configService) : new NoopPushProvider();
      },
    },
    PushService,
  ],
  exports: [PushService],
})
export class PushModule {}
