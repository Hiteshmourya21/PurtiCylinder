import * as fs from 'node:fs';
import * as admin from 'firebase-admin';
import { ConfigService } from '@nestjs/config';
import { PushMessage, PushProvider, PushResult } from '../push.interface';

// FCM error codes that mean "this token is dead, stop trying it" — anything
// else (rate limiting, transient network) should NOT prune the token.
const DEAD_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

export class FcmPushProvider implements PushProvider {
  private readonly app: admin.app.App;

  constructor(configService: ConfigService) {
    const serviceAccountPath = configService.getOrThrow<string>('firebase.serviceAccountJson');
    const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
    this.app = admin.apps.length
      ? (admin.app() as admin.app.App)
      : admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }

  async send(tokens: string[], message: PushMessage): Promise<PushResult> {
    if (tokens.length === 0) return { invalidTokens: [] };

    const response = await admin.messaging(this.app).sendEachForMulticast({
      tokens,
      // A "notification" payload (not data-only) lets Android's system tray
      // display it automatically when the app is backgrounded/killed, with
      // zero extra native display code — see App/app.md's push section.
      notification: { title: message.title, body: message.body },
      data: message.data,
    });

    const invalidTokens: string[] = [];
    response.responses.forEach((result, index) => {
      if (!result.success && result.error && DEAD_TOKEN_CODES.has(result.error.code)) {
        invalidTokens.push(tokens[index]);
      }
    });
    return { invalidTokens };
  }
}
