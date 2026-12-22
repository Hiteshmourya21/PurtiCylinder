import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '../enums/role.enum';
import { MAIL_PROVIDER, MailProvider } from './mail.interface';
import { DailySummary, renderDailySummaryEmail, SummaryLanguage } from './templates/daily-summary-email';
import { renderOnboardingEmail } from './templates/onboarding-email';

// Tenant roles only — PLATFORM_ADMIN has no self-serve portal login link
// convention (utility-portal accounts are provisioned by hand, not through
// either of the two call sites that send this email).
const LOGIN_PATH_BY_ROLE: Partial<Record<Role, string>> = {
  [Role.ADMIN]: '/admin/login',
  [Role.DELIVERY_AGENT]: '/delivery/login',
  [Role.CONSUMER]: '/user/login',
};

export interface OnboardingEmailInput {
  name: string;
  email: string;
  password: string;
  role: Role;
  agencyName?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_PROVIDER) private readonly provider: MailProvider,
    private readonly configService: ConfigService,
  ) {}

  // Never throws — a mail provider hiccup must never break account creation
  // (same discipline as NotificationsService.create()'s realtime emit).
  async sendOnboardingEmail(input: OnboardingEmailInput): Promise<void> {
    const loginPath = LOGIN_PATH_BY_ROLE[input.role];
    if (!loginPath) return;

    try {
      const frontendBaseUrl = this.configService.getOrThrow<string>('frontendBaseUrl');
      const { subject, html, text } = renderOnboardingEmail({
        name: input.name,
        email: input.email,
        password: input.password,
        loginUrl: `${frontendBaseUrl}${loginPath}`,
        agencyName: input.agencyName,
        // No dedicated "support" address configured yet — the from-address
        // is already a real monitored inbox, so it doubles as the contact
        // shown in the footer rather than adding a new required env var.
        supportEmail: this.configService.get<string>('mail.fromEmail'),
      });
      await this.provider.send({ to: { email: input.email, name: input.name }, subject, html, text });
    } catch (error) {
      // No address in the log: email is personal data (DPDP).
      this.logger.warn(`Failed to send onboarding email (role=${input.role}): ${(error as Error).message}`);
    }
  }

  /** Yesterday's numbers for an agency owner. Never throws; a lost one is not sent again. */
  async sendDailySummary(input: {
    to: { email: string; name: string };
    agencyName: string;
    language: SummaryLanguage;
    summary: DailySummary;
  }): Promise<void> {
    try {
      const appUrl = `${this.configService.getOrThrow<string>('frontendBaseUrl')}/admin/dashboard`;
      await this.provider.send({ to: input.to, ...renderDailySummaryEmail({ ...input, appUrl }) });
    } catch (error) {
      this.logger.warn(`Failed to send a daily summary: ${(error as Error).message}`);
    }
  }

  /**
   * Tells the platform owner there is a new demo request. Carries no personal
   * data: the details stay in the platform portal. Never throws, because the
   * request is already saved.
   */
  sendDemoRequestAlert(): Promise<void> {
    return this.alertPlatformOwner(
      'New demo request on CylinderKhata',
      'Someone asked for a demo.',
      '/utility/demo-requests',
    );
  }

  /** An agency owner asked to delete their account, which only the platform can finish. */
  sendOwnerDeletionAlert(): Promise<void> {
    return this.alertPlatformOwner(
      'An agency owner asked to delete their account',
      'An agency owner asked to delete their account. Finishing it closes the agency.',
      '/utility/dashboard',
    );
  }

  private async alertPlatformOwner(subject: string, message: string, path: string): Promise<void> {
    const to = this.configService.get<string>('mail.demoRequestTo');
    if (!to) return;
    try {
      const url = `${this.configService.getOrThrow<string>('frontendBaseUrl')}${path}`;
      await this.provider.send({
        to: { email: to },
        subject,
        text: `${message} See the details: ${url}`,
        html: `<p>${message}</p><p><a href="${url}">See the details</a></p>`,
      });
    } catch (error) {
      this.logger.warn(`Failed to send "${subject}": ${(error as Error).message}`);
    }
  }
}
