import { ConfigService } from '@nestjs/config';
import { MailMessage, MailProvider } from '../mail.interface';

// Brevo's transactional email REST API — a single POST, so a plain fetch
// call is simpler than pulling in Brevo's own SDK for one endpoint. Node's
// built-in fetch (Node 18+) needs no new HTTP client dependency.
const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

export class BrevoMailProvider implements MailProvider {
  constructor(private readonly configService: ConfigService) {}

  async send(message: MailMessage): Promise<void> {
    const apiKey = this.configService.getOrThrow<string>('mail.brevoApiKey');
    const fromEmail = this.configService.getOrThrow<string>('mail.fromEmail');
    const fromName = this.configService.get<string>('mail.fromName') ?? fromEmail;

    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: message.to.email, name: message.to.name }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Brevo send failed (${response.status}): ${body}`);
    }
  }
}
