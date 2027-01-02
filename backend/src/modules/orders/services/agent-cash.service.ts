import { Inject, Injectable } from '@nestjs/common';
import { PaymentMethod } from '../../../common/enums/order-status.enum';
import { TransactionContext } from '../../../common/persistence/transaction.interface';
import { indiaDayStart, nextDate } from '../../../common/utils/india-date.util';
import { toPaisa } from '../../../common/utils/money.util';
import { LedgerService } from '../../ledger/ledger.service';
import { UdharTaken } from '../../ledger/repositories/ledger.repository';
import { ORDER_REPOSITORY, OrderRepository } from '../repositories/order.repository';

export type CollectedByMethod = Record<PaymentMethod, number>;

/** Which agent holds how much of the agency's cash, from orders and from udhar. Used by day close. */
@Injectable()
export class AgentCashService {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    private readonly ledger: LedgerService,
  ) {}

  async uncountedFor(agencyId: string, agentId: string, ctx?: TransactionContext): Promise<number> {
    // One after the other: a transaction runs one query at a time.
    const [order] = await this.orders.listUncountedCash(agencyId, agentId, ctx);
    const [udhar] = await this.ledger.sumUncountedCash(agencyId, agentId, ctx);
    return toPaisa((order?.amount ?? 0) + (udhar?.amount ?? 0));
  }

  async uncountedByAgent(agencyId: string): Promise<Map<string, number>> {
    const rows = await Promise.all([
      this.orders.listUncountedCash(agencyId),
      this.ledger.sumUncountedCash(agencyId),
    ]);
    const byAgent = new Map<string, number>();
    for (const { agentId, amount } of rows.flat()) {
      byAgent.set(agentId, toPaisa((byAgent.get(agentId) ?? 0) + amount));
    }
    return byAgent;
  }

  /** From whom each agent took udhar, for the owner to check: not counted yet, or taken that day. */
  async udharTakenByAgent(agencyId: string, date: string): Promise<Map<string, UdharTaken[]>> {
    const byAgent = new Map<string, UdharTaken[]>();
    for (const taken of await this.ledger.listTakenByAgents(agencyId, indiaDayStart(date))) {
      byAgent.set(taken.agentId, [...(byAgent.get(taken.agentId) ?? []), taken]);
    }
    return byAgent;
  }

  async markCounted(
    agencyId: string,
    agentId: string,
    handoverId: string,
    ctx?: TransactionContext,
  ): Promise<void> {
    await this.orders.markCashCounted(agencyId, agentId, handoverId, ctx);
    await this.ledger.markCashCounted(agencyId, agentId, handoverId, ctx);
  }

  /** Money customers really paid for orders. Udhar is not money yet, and an advance was counted when it was paid. */
  async moneyTaken(agencyId: string, from: Date, before: Date): Promise<number> {
    const rows = await this.orders.sumCollectedByMethod(agencyId, from, before);
    const notNew = [PaymentMethod.CREDIT, PaymentMethod.ADVANCE];
    return rows.reduce((sum, row) => (notNew.includes(row.method) ? sum : sum + row.amount), 0);
  }

  /**
   * What was taken on one Indian calendar day. `total` is for orders, `udhar` is
   * what agents took from customers' udhar, and `byAgent` is both together.
   */
  async collectedOn(agencyId: string, date: string) {
    const day = [indiaDayStart(date), indiaDayStart(nextDate(date))] as const;
    const [orderRows, udharRows] = await Promise.all([
      this.orders.sumCollectedByMethod(agencyId, ...day),
      this.ledger.sumCollectedByAgents(agencyId, ...day),
    ]);
    const total = emptyTotals();
    const udhar = emptyTotals();
    for (const { method, amount } of orderRows) total[method] += amount;
    for (const { method, amount } of udharRows) udhar[method] += amount;
    const byAgent = new Map<string, CollectedByMethod>();
    for (const { agentId, method, amount } of [...orderRows, ...udharRows]) {
      if (!agentId) continue;
      const agent = byAgent.get(agentId) ?? emptyTotals();
      agent[method] += amount;
      byAgent.set(agentId, agent);
    }
    return { total, udhar, byAgent };
  }
}

export function emptyTotals(): CollectedByMethod {
  return Object.fromEntries(Object.values(PaymentMethod).map((method) => [method, 0])) as CollectedByMethod;
}

export function addTotals(a: CollectedByMethod, b: CollectedByMethod): CollectedByMethod {
  return Object.fromEntries(
    Object.values(PaymentMethod).map((method) => [method, a[method] + b[method]]),
  ) as CollectedByMethod;
}
