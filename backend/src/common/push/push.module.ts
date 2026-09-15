import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { UsersModule } from '../../modules/users/users.module';
import { PUSH_PROVIDER } from './push.interface';
import { FcmPushProvider } from './providers/fcm-push.provider';
import { NoopPushProvider } from './providers/noop-push.provider';
import { PushService } from './push.service';

const logger = new Logger('PushModule');

@Module({
  imports: [ConfigModule, UsersModule],
  providers: [
    {
      provide: PUSH_PROVIDER,
      inject: [ConfigService],
      // No FIREBASE_SERVICE_ACCOUNT_JSON configured -> noop, same "safe
      // default on a fresh checkout" role ConsoleMailProvider plays for mail.
      // Logged at boot (once, here — not per-send) so a deploy's startup
      // logs immediately show which provider is live, without needing to
      // wait for a push attempt to find out.
      useFactory: (configService: ConfigService) => {
        const serviceAccountPath = configService.get<string>('firebase.serviceAccountJson');
        if (!serviceAccountPath) {
          logger.warn('FIREBASE_SERVICE_ACCOUNT_JSON not set — using NoopPushProvider, no push will be sent');
          return new NoopPushProvider();
        }
        logger.log('FIREBASE_SERVICE_ACCOUNT_JSON set — using FcmPushProvider');
        return new FcmPushProvider(configService);
      },
    },
    PushService,
  ],
  exports: [PushService],
})
export class PushModule {}
