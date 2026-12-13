import { Logger } from '@nestjs/common';
import { MailMessage, MailProvider } from '../mail.interface';

// The default provider whenever no real one is configured (no BREVO_API_KEY
// set) — a fresh checkout never hard-fails or accidentally sends a real
// email. Also what this feature's own live verification uses, since it
// makes the full pipeline observable without a real provider key.
export class ConsoleMailProvider implements MailProvider {
  private readonly logger = new Logger('Mail (console)');

  async send(message: MailMessage): Promise<void> {
    // Never print recipients or bodies (personal data, onboarding passwords)
    // outside local development, e.g. if prod is ever left without a provider.
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(`Mail not sent (no MAIL_PROVIDER configured): "${message.subject}"`);
      return;
    }
    this.logger.log(
      `To: ${message.to.name ? `${message.to.name} <${message.to.email}>` : message.to.email}\n` +
        `Subject: ${message.subject}\n` +
        `${message.text ?? message.html}`,
    );
  }
}
