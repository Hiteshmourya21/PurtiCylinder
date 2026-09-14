import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MAIL_PROVIDER } from './mail.interface';
import { BrevoMailProvider } from './providers/brevo-mail.provider';
import { ConsoleMailProvider } from './providers/console-mail.provider';
import { MailService } from './mail.service';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: MAIL_PROVIDER,
      inject: [ConfigService],
      // The whole "swap mail provider later" story: add a class under
      // providers/ and a case here. Defaults to console (no real send) so a
      // fresh checkout with no BREVO_API_KEY never hard-fails or spams a
      // real inbox.
      useFactory: (configService: ConfigService) => {
        const provider = configService.get<string>('mail.provider') ?? 'console';
        switch (provider) {
          case 'brevo':
            return new BrevoMailProvider(configService);
          case 'console':
            return new ConsoleMailProvider();
          default:
            throw new Error(`Unknown MAIL_PROVIDER: ${provider}`);
        }
      },
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
