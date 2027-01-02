import { Inject, Injectable, Logger } from '@nestjs/common';
import { FeedQuery } from '../../common/utils/feed.util';
import { AppException, ConflictAppException } from '../../common/exceptions/app.exception';
import { Role } from '../../common/enums/role.enum';
import { TransactionContext, UNIT_OF_WORK, UnitOfWork } from '../../common/persistence/transaction.interface';
import { indiaDate, nextDate } from '../../common/utils/india-date.util';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { requestRef } from '../notifications/request-ref';
import { OrdersService } from '../orders/orders.service';
import { addTotals, AgentCashService, emptyTotals } from '../orders/services/agent-cash.service';
import { UsersService } from '../users/users.service';
import { SettleHandoverDto } from './dto/settle-handover.dto';
import { AGENT_HANDOVER_REPOSITORY, AgentHandoverRepository } from './repositories/agent-handover.repository';
import { BUSINESS_DAY_REPOSITORY, BusinessDayRepository } from './repositories/business-day.repository';
import { countNotes } from './util/notes.util';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

/**
 * Counting the cash agents bring back. The expected amount always comes from
 * recorded payments, never from what the agent declares. Closing a day stops
 * anything more from being booked on it; it never stops a delivery, so cash
 * taken later that evening simply counts towards the next day.
 */
@Injectable()
export class DayCloseService {
  private readonly logger = new Logger(DayCloseService.name);

  constructor(
    @Inject(AGENT_HANDOVER_REPOSITORY) private readonly handovers: AgentHandoverRepository,
    @Inject(BUSINESS_DAY_REPOSITORY) private readonly days: BusinessDayRepository,
    private readonly agentCash: AgentCashService,
    private readonly ordersService: OrdersService,
    private readonly usersService: UsersService,
    private readonly notificationsService: NotificationsService,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
  ) {}

  /** The day a count made now belongs to: today, or tomorrow once today is closed. */
  private async bookingDate(agencyId: string, ctx?: TransactionContext): Promise<string> {
    const today = indiaDate();
    const day = await this.days.find(agencyId, today, ctx);
    return day?.closedAt ? nextDate(today) : today;
  }

  /** The admin's page: who holds cash, what came in today, what was counted. */
  async getToday(agencyId: string) {
    const date = indiaDate();
    const [day, agents, uncounted, collected, waiting, settled] = await Promise.all([
      this.days.find(agencyId, date),
      this.usersService.listByAgency(agencyId, Role.DELIVERY_AGENT),
      this.agentCash.uncountedByAgent(agencyId),
      this.agentCash.collectedOn(agencyId, date),
      this.handovers.listWaiting(agencyId),
      this.handovers.listSettled(agencyId, { date, limit: 200 }),
    ]);
    const waitingByAgent = new Map(waiting.map((handover) => [String(handover.agent), handover]));

    return {
      date,
      closedAt: day?.closedAt ?? null,
      // Udhar that agents took is in their cash too.
      collected: addTotals(collected.total, collected.udhar),
      cashWithAgents: [...uncounted.values()].reduce((sum, amount) => sum + amount, 0),
      agents: agents
        // A disabled agent still shows while they hold the agency's money.
        .filter((agent) => agent.isActive || uncounted.has(agent._id) || waitingByAgent.has(agent._id))
        .map((agent) => ({
          agent: { _id: agent._id, name: agent.name },
          cash: uncounted.get(agent._id) ?? 0,
          collectedToday: collected.byAgent.get(agent._id) ?? emptyTotals(),
          filledInventory: agent.filledInventory ?? {},
          emptyInventory: agent.emptyInventory ?? {},
          faultyInventory: agent.faultyInventory ?? {},
          waiting: waitingByAgent.get(agent._id) ?? null,
        })),
      settled,
    };
  }

  /** Handovers sent and not counted yet, with the agent's name. */
  async listWaiting(agencyId: string) {
    const [waiting, agents] = await Promise.all([
      this.handovers.listWaiting(agencyId),
      this.usersService.listByAgency(agencyId, Role.DELIVERY_AGENT),
    ]);
    const nameOf = new Map(agents.map((agent) => [agent._id, agent.name]));
    return waiting.map((handover) => {
      const _id = String(handover.agent);
      return { ...handover, agent: { _id, name: nameOf.get(_id) ?? '' } };
    });
  }

  /** The agent's own page. */
  async getMine(agencyId: string, agentId: string) {
    const date = indiaDate();
    const [cash, collected, waiting, recent] = await Promise.all([
      this.agentCash.uncountedFor(agencyId, agentId),
      this.agentCash.collectedOn(agencyId, date),
      this.handovers.findWaiting(agencyId, agentId),
      this.handovers.listSettled(agencyId, { agentId, limit: 10 }),
    ]);
    return { date, cash, collectedToday: collected.byAgent.get(agentId) ?? emptyTotals(), waiting, recent };
  }

  async submit(agencyId: string, agentId: string, rawNotes: Record<string, number>) {
    const { notes, total } = countNotes(rawNotes);
    const expectedCash = await this.agentCash.uncountedFor(agencyId, agentId);
    if (total === 0 && expectedCash === 0) {
      throw new ConflictAppException('NOTHING_TO_HAND_OVER', 'You have no cash to hand over.');
    }
    const handover = await this.handovers.submit({
      agency: agencyId,
      agent: agentId,
      declaredNotes: notes,
      declaredCash: total,
      expectedCash,
    });

    const agent = await this.usersService.findByIdOrThrow(agentId);
    const admins = await this.usersService.listByAgency(agencyId, Role.ADMIN);
    await this.notify(
      admins.map((admin) => admin._id),
      agencyId,
      NotificationType.HANDOVER_SUBMITTED,
      'Cash handover to count',
      `${agent.name} sent a handover of ${rupees(total)}. Count it with them.`,
      requestRef('handover', handover._id),
    );
    return handover;
  }

  async settle(agencyId: string, adminId: string, dto: SettleHandoverDto) {
    const agent = await this.usersService.findByIdScopedOrThrow(dto.agentId, agencyId);
    if (agent.role !== Role.DELIVERY_AGENT) {
      throw new ConflictAppException('NOT_A_DELIVERY_AGENT', 'This user is not a delivery agent.');
    }
    const { notes, total: countedCash } = countNotes(dto.notes);
    const empties = Object.fromEntries(Object.entries(dto.empties ?? {}).filter(([, qty]) => qty !== 0));
    if (Object.values(empties).some((qty) => !Number.isInteger(qty) || qty < 0)) {
      throw new AppException('INVALID_CYLINDER_QUANTITY', 'Enter cylinder counts as whole numbers.');
    }
    const hasEmpties = Object.keys(empties).length > 0;
    if (hasEmpties && !dto.warehouseId) {
      throw new AppException('WAREHOUSE_REQUIRED', 'Choose the godown the empties go to.');
    }

    const handover = await this.unitOfWork.runInTransaction(async (ctx) => {
      const expectedCash = await this.agentCash.uncountedFor(agencyId, agent._id, ctx);
      if (Math.abs(expectedCash - dto.expectedCash) >= 0.01) {
        throw new ConflictAppException(
          'HANDOVER_AMOUNT_CHANGED',
          'The amount changed while you were counting. Check it and settle again.',
        );
      }
      if (expectedCash === 0 && countedCash === 0 && !hasEmpties) {
        const waiting = await this.handovers.findWaiting(agencyId, agent._id, ctx);
        if (!waiting) {
          throw new ConflictAppException('NOTHING_TO_SETTLE', 'This agent has nothing to hand over.');
        }
      }
      const reason = dto.reason?.trim() || null;
      const differs = Math.abs(countedCash - expectedCash) >= 0.01;
      if (differs && !reason) {
        throw new ConflictAppException('REASON_REQUIRED', 'Write a reason for the difference.');
      }

      const date = await this.bookingDate(agencyId, ctx);
      const settled = await this.handovers.settle(
        {
          agency: agencyId,
          agent: agent._id,
          date,
          expectedCash,
          countedNotes: notes,
          countedCash,
          reason: differs ? reason : null,
          empties,
          warehouse: hasEmpties ? (dto.warehouseId as string) : null,
          settledBy: adminId,
        },
        ctx,
      );
      await this.agentCash.markCounted(agencyId, agent._id, settled._id, ctx);
      await this.days.addHandover(agencyId, date, { expected: expectedCash, counted: countedCash }, ctx);
      if (hasEmpties) {
        await this.ordersService.moveEmptiesToWarehouse(
          agencyId,
          agent._id,
          dto.warehouseId as string,
          empties,
          adminId,
          ctx,
        );
      }
      return settled;
    });

    const difference = countedCash - handover.expectedCash;
    await this.notify(
      [agent._id],
      agencyId,
      NotificationType.HANDOVER_SETTLED,
      'Handover counted',
      difference === 0
        ? `Your agency counted ${rupees(countedCash)}. It matches.`
        : `Your agency counted ${rupees(countedCash)}, ${rupees(Math.abs(difference))} ${difference < 0 ? 'short' : 'extra'}. Reason: ${handover.reason}`,
    );
    return handover;
  }

  async closeDay(agencyId: string, adminId: string, date: string) {
    const today = indiaDate();
    if (date > today) {
      throw new ConflictAppException('DAY_NOT_STARTED', 'This day has not started yet.');
    }
    // Cash still out now belongs to today, so it can't hold up an earlier day.
    if (date === today) {
      const [uncounted, waiting] = await Promise.all([
        this.agentCash.uncountedByAgent(agencyId),
        this.handovers.listWaiting(agencyId),
      ]);
      if (waiting.length > 0 || [...uncounted.values()].some((amount) => amount > 0)) {
        throw new ConflictAppException('AGENTS_NOT_SETTLED', 'Settle every agent before you close the day.');
      }
    }
    const closed = await this.unitOfWork.runInTransaction((ctx) =>
      this.days.close(agencyId, date, adminId, ctx),
    );
    if (!closed) throw new ConflictAppException('DAY_ALREADY_CLOSED', 'This day is already closed.');
    return closed;
  }

  async listDays(agencyId: string, page = 1, limit = 20) {
    const { data, total } = await this.days.list(agencyId, { page, limit });
    return { data, total, page, limit };
  }

  listHandovers(agencyId: string, filters: { date?: string; agentId?: string }) {
    return this.handovers.listSettled(agencyId, { ...filters, limit: 200 });
  }

  async listForMoneyHistory(agencyId: string, query: FeedQuery) {
    const counts = await this.handovers.listCounted(agencyId, query);
    return counts.map((count) => ({
      _id: count._id,
      at: count.settledAt as Date,
      type: 'cash_count',
      actor: count.settledBy,
      customer: null,
      agent: count.agent,
      order: null,
      amount: count.countedCash,
      expected: count.expectedCash,
      method: null,
      note: count.reason,
    }));
  }

  // The count is already saved, so a failed message must not look like a failed count.
  private async notify(
    recipientIds: string[],
    agencyId: string,
    type: NotificationType,
    title: string,
    message: string,
    ref?: string,
  ): Promise<void> {
    const results = await Promise.allSettled(
      recipientIds.map((recipientId) =>
        this.notificationsService.create({ agencyId, recipientId, type, title, message, requestRef: ref }),
      ),
    );
    if (results.some((result) => result.status === 'rejected')) {
      this.logger.warn(`Could not send a ${type} notification for agency ${agencyId}`);
    }
  }
}
