export interface MailMessage {
  to: { email: string; name?: string };
  subject: string;
  html: string;
  text?: string;
}

// One interface, swappable implementations (see providers/) — the entire
// "change mail provider later" story is picking a different useFactory
// branch in mail.module.ts. Nothing outside this folder ever imports a
// concrete provider directly.
export interface MailProvider {
  send(message: MailMessage): Promise<void>;
}

export const MAIL_PROVIDER = Symbol('MAIL_PROVIDER');
