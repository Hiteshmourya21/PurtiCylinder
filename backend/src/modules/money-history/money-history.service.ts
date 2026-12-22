import { Injectable } from '@nestjs/common';
import { feedOrder, FeedQuery } from '../../common/utils/feed.util';
import { DayCloseService } from '../day-close/day-close.service';
import { LedgerService } from '../ledger/ledger.service';
import { OrdersService } from '../orders/orders.service';

export type MoneyHistoryType =
  | 'payment'
  | 'udhar_given'
  | 'repayment'
  | 'adjustment'
  | 'cash_count'
  | 'order_closed'
  | 'order_closed_short'
  | 'order_cancelled';

interface Named {
  _id: string;
  name: string;
}

export interface MoneyHistoryRow {
  _id: string;
  at: Date;
  type: MoneyHistoryType;
  /** Who did it. */
  actor: Named | null;
  customer: Named | null;
  /** Whose cash was counted. */
  agent: Named | null;
  order: string | null;
  amount: number | null;
  /** For a cash count: what recorded payments say the agent should have had. */
  expected: number | null;
  method: string | null;
  note: string | null;
}

const PAGE_SIZE = 30;

/** Who did what with the agency's money: read from the records each action already leaves. */
@Injectable()
export class MoneyHistoryService {
  constructor(
    private readonly orders: OrdersService,
    private readonly ledger: LedgerService,
    private readonly dayClose: DayCloseService,
  ) {}

  async list(agencyId: string, query: Omit<FeedQuery, 'limit'>) {
    // One more than a page from each, to know whether anything is left.
    const page: FeedQuery = { ...query, limit: PAGE_SIZE + 1 };
    const sources = await Promise.all([
      this.orders.listMoneyEvents(agencyId, page),
      this.ledger.listForMoneyHistory(agencyId, page),
      this.dayClose.listForMoneyHistory(agencyId, page),
    ]);
    const rows = (sources.flat() as MoneyHistoryRow[]).sort(feedOrder);
    return { data: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
  }
}
