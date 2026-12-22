import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { MailService } from '../../common/mail/mail.service';
import { DailySummary } from '../../common/mail/templates/daily-summary-email';
import { indiaDate, indiaDayStart } from '../../common/utils/india-date.util';
import { AgenciesService } from '../agencies/agencies.service';
import { LedgerService } from '../ledger/ledger.service';
import { OrdersService } from '../orders/orders.service';
import { AgentCashService } from '../orders/services/agent-cash.service';
import { UsersService } from '../users/users.service';
import { WarehousesService } from '../warehouses/warehouses.service';

const HOUR_MS = 60 * 60 * 1000;
const SEND_FROM_HOUR = 7;

/** Emails each owner who asked for it how yesterday went. */
@Injectable()
export class DailySummaryService {
  private readonly logger = new Logger(DailySummaryService.name);

  constructor(
    private readonly agencies: AgenciesService,
    private readonly orders: OrdersService,
    private readonly payments: AgentCashService,
    private readonly ledger: LedgerService,
    private readonly warehouses: WarehousesService,
    private readonly users: UsersService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Checked often instead of once in the morning: the server may be asleep at
   * seven, and then the emails go out when the first person opens the app.
   */
  @Cron('*/10 * * * *')
  async sendDue(now = new Date()): Promise<void> {
    const today = indiaDate(now);
    const dayStart = indiaDayStart(today);
    if (now.getTime() < dayStart.getTime() + SEND_FROM_HOUR * HOUR_MS) return;
    const yesterday = indiaDate(new Date(dayStart.getTime() - HOUR_MS));

    const due = await this.agencies.listDailySummaryDue(yesterday);
    if (due.length === 0) return;
    // The mail account has one daily allowance. Sign-in emails need some of it.
    const limit = this.config.get<number>('mail.dailySummaryLimit') ?? 200;
    const left = Math.max(0, limit - (await this.agencies.countDailySummaries(yesterday)));
    if (due.length > left) {
      this.logger.warn(`Daily summary limit of ${limit} reached: ${due.length - left} not sent.`);
    }

    for (const agency of due.slice(0, left)) {
      try {
        // Claimed first, so an agency gets one email even if two servers run this.
        if (!(await this.agencies.claimDailySummary(agency.id, yesterday))) continue;
        const summary = await this.summarize(agency.id, yesterday, dayStart);
        if (!hadActivity(summary)) continue;
        const owner = await this.users.findByIdScopedOrNull(agency.ownerId, agency.id);
        if (!owner?.isActive) continue;
        await this.mail.sendDailySummary({
          to: { email: owner.email, name: owner.name },
          agencyName: agency.name,
          language: agency.language,
          summary,
        });
      } catch (error) {
        // One agency's failure must not hold up the rest.
        this.logger.error(
          `Daily summary failed for agency ${agency.id}`,
          error instanceof Error ? error.stack : error,
        );
      }
    }
  }

  private async summarize(agencyId: string, date: string, dayEnd: Date): Promise<DailySummary> {
    const dayStart = indiaDayStart(date);
    const [collected, delivered, udharPaidBack, newUdhar, lowStock] = await Promise.all([
      this.payments.collectedOn(agencyId, date),
      this.orders.sumDelivered(agencyId, dayStart, dayEnd),
      this.ledger.sumRepayments(agencyId, dayStart, dayEnd),
      this.ledger.sumNewUdhar(agencyId, dayStart, dayEnd),
      this.warehouses.getLowStockSummary(agencyId),
    ]);
    const { cash, upi, card } = collected.total;
    return { date, ...delivered, cash, upi, card, udharPaidBack, newUdhar, lowStock };
  }
}

/** A closed day needs no email. */
function hadActivity({ orders, cash, upi, card, udharPaidBack, newUdhar }: DailySummary): boolean {
  return [orders, cash, upi, card, udharPaidBack, newUdhar].some((value) => value > 0);
}
