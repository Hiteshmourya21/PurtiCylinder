import { Inject, Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../../modules/users/users.service';
import { PUSH_PROVIDER, PushMessage, PushProvider } from './push.interface';

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    @Inject(PUSH_PROVIDER) private readonly provider: PushProvider,
    private readonly usersService: UsersService,
  ) {}

  // Never throws — a push failure must never break notification creation,
  // same discipline as MailService.sendOnboardingEmail and the socket emit
  // in NotificationsService.create().
  async sendToUser(userId: string, message: PushMessage): Promise<void> {
    try {
      const tokens = await this.usersService.getDeviceTokens(userId);
      this.logger.log(
        `[Push] user=${userId}, tokens=${tokens.length}, provider=${this.provider.constructor.name}`,
      );

      if (tokens.length === 0) {
        this.logger.debug(`No device tokens registered for user ${userId} — nothing to push`);
        return;
      }

      const { invalidTokens } = await this.provider.send(tokens, message);
      this.logger.log(
        `Pushed "${message.title}" to user ${userId} (${tokens.length} token(s), ${invalidTokens.length} pruned)`,
      );
      if (invalidTokens.length > 0) {
        await this.usersService.removeDeviceTokens(userId, invalidTokens);
      }
    } catch (error) {
      this.logger.warn(`Failed to send push to user ${userId}: ${(error as Error).message}`);
    }
  }
}
