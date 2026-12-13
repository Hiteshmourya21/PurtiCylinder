import { Logger } from '@nestjs/common';
import { PushMessage, PushProvider, PushResult } from '../push.interface';

// The default whenever FIREBASE_SERVICE_ACCOUNT_JSON isn't set — a fresh
// checkout never hard-fails just because push isn't configured yet, same
// role ConsoleMailProvider plays for mail.
export class NoopPushProvider implements PushProvider {
  private readonly logger = new Logger('Push (noop)');

  async send(tokens: string[], message: PushMessage): Promise<PushResult> {
    // No title/body in logs: notification text can contain customer names.
    this.logger.debug(`Would push to ${tokens.length} token(s)`);
    return { invalidTokens: [] };
  }
}
