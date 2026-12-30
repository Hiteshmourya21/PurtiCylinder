import { Inject, Injectable } from '@nestjs/common';
import { PaymentMethod } from '../../../common/enums/order-status.enum';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { indiaDayStart, nextDate } from '../../../common/utils/india-date.util';
import { ORDER_REPOSITORY, OrderRepository } from '../repositories/order.repository';

export type CollectedByMethod = Record<PaymentMethod, number>;

/** Which agent holds how much of the agency's cash. Used by day close. */
@Injectable()
export class AgentCashService {
  constructor(@Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository) {}

  async uncountedFor(agencyId: string, agentId: string, ctx?: TransactionContext): Promise<number> {
    const [row] = await this.orders.listUncountedCash(agencyId, agentId, ctx);
    return row?.amount ?? 0;
  }

  async uncountedByAgent(agencyId: string): Promise<Map<string, number>> {
    const rows = await this.orders.listUncountedCash(agencyId);
    return new Map(rows.map((row) => [row.agentId, row.amount]));
  }

  markCounted(
    agencyId: string,
    agentId: string,
    handoverId: string,
    ctx?: TransactionContext,
  ): Promise<void> {
    return this.orders.markCashCounted(agencyId, agentId, handoverId, ctx);
  }

  /** Money customers really paid for orders. Udhar is not money yet, and an advance was counted when it was paid. */
  async moneyTaken(agencyId: string, from: Date, before: Date): Promise<number> {
    const rows = await this.orders.sumCollectedByMethod(agencyId, from, before);
    const notNew = [PaymentMethod.CREDIT, PaymentMethod.ADVANCE];
    return rows.reduce((sum, row) => (notNew.includes(row.method) ? sum : sum + row.amount), 0);
  }

  /** What was taken on one Indian calendar day: in total, and by each agent. */
  async collectedOn(agencyId: string, date: string) {
    const rows = await this.orders.sumCollectedByMethod(
      agencyId,
      indiaDayStart(date),
      indiaDayStart(nextDate(date)),
    );
    const total = emptyTotals();
    const byAgent = new Map<string, CollectedByMethod>();
    for (const { agentId, method, amount } of rows) {
      total[method] += amount;
      if (!agentId) continue;
      const agent = byAgent.get(agentId) ?? emptyTotals();
      agent[method] += amount;
      byAgent.set(agentId, agent);
    }
    return { total, byAgent };
  }
}

export function emptyTotals(): CollectedByMethod {
  return Object.fromEntries(Object.values(PaymentMethod).map((method) => [method, 0])) as CollectedByMethod;
}
