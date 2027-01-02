import { Role } from '../../common/enums/role.enum';
import { indiaDate, nextDate } from '../../common/utils/india-date.util';
import { emptyTotals } from '../orders/services/agent-cash.service';
import { DayCloseService } from './day-close.service';

function build({ cash = 5520, closed = false, waiting = [] as any[] } = {}) {
  const handovers = {
    submit: jest.fn(async (data: any) => ({ _id: 'h1', ...data })),
    findWaiting: jest.fn(async () => waiting[0] ?? null),
    listWaiting: jest.fn(async () => waiting),
    settle: jest.fn(async (data: any) => ({ _id: 'h1', ...data })),
    listSettled: jest.fn(async () => []),
  };
  const days = {
    find: jest.fn(async () => (closed ? { closedAt: new Date() } : null)),
    addHandover: jest.fn(async () => undefined),
    close: jest.fn(async (_agency: string, date: string): Promise<any> => ({ date, closedAt: new Date() })),
  };
  const agentCash = {
    uncountedFor: jest.fn(async () => cash),
    uncountedByAgent: jest.fn(async () => new Map(cash ? [['agent-1', cash]] : [])),
    markCounted: jest.fn(async () => undefined),
    collectedOn: jest.fn(async () => ({ total: emptyTotals(), udhar: emptyTotals(), byAgent: new Map() })),
    udharTakenByAgent: jest.fn(async () => new Map([['agent-1', [{ _id: 'l1', notTold: 'no_phone' }]]])),
  };
  const users = {
    findByIdScopedOrThrow: jest.fn(async (id: string) => ({
      _id: id,
      name: 'Ravi',
      role: Role.DELIVERY_AGENT,
    })),
    findByIdOrThrow: jest.fn(async (id: string) => ({ _id: id, name: 'Ravi' })),
    listByAgency: jest.fn(async () => [{ _id: 'admin-1' }]),
  };
  const notifications = { create: jest.fn(async (): Promise<any> => undefined) };
  const ctx = { tx: true };
  const service = new DayCloseService(
    handovers as any,
    days as any,
    agentCash as any,
    users as any,
    notifications as any,
    { runInTransaction: (work: any) => work(ctx) } as any,
  );
  return { service, handovers, days, agentCash, users, notifications, ctx };
}

describe('DayCloseService.getToday', () => {
  it('shows with each agent from whom they took udhar', async () => {
    const { service, users } = build();
    users.listByAgency.mockResolvedValue([
      { _id: 'agent-1', name: 'Ravi', isActive: true },
      { _id: 'agent-2', name: 'Imran', isActive: true },
    ] as any);
    const { agents } = await service.getToday('ag');
    expect(agents.map(({ udharTaken }) => udharTaken.map(({ _id }) => _id))).toEqual([['l1'], []]);
  });
});

describe('DayCloseService.settle', () => {
  it('settles a matching count and marks the payments as counted in the same transaction', async () => {
    const { service, handovers, days, agentCash, ctx } = build();
    await service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, receivedCash: 5520 });
    expect(handovers.settle).toHaveBeenCalledWith(
      expect.objectContaining({ expectedCash: 5520, countedCash: 5520, reason: null, date: indiaDate() }),
      ctx,
    );
    expect(agentCash.markCounted).toHaveBeenCalledWith('ag', 'agent-1', 'h1', ctx);
    expect(days.addHandover).toHaveBeenCalledWith('ag', indiaDate(), { expected: 5520, counted: 5520 }, ctx);
  });

  it('needs a reason when the count differs', async () => {
    const { service, agentCash } = build();
    const dto = { agentId: 'agent-1', expectedCash: 5520, receivedCash: 5500 };
    await expect(service.settle('ag', 'admin-1', { ...dto, reason: '  ' })).rejects.toMatchObject({
      response: { code: 'REASON_REQUIRED' },
    });
    expect(agentCash.markCounted).not.toHaveBeenCalled();
    await expect(service.settle('ag', 'admin-1', { ...dto, reason: 'Gave change' })).resolves.toMatchObject({
      reason: 'Gave change',
    });
  });

  it('refuses when a payment came in after the admin opened the page', async () => {
    const { service, handovers } = build({ cash: 6000 });
    await expect(
      service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, receivedCash: 5520 }),
    ).rejects.toMatchObject({ response: { code: 'HANDOVER_AMOUNT_CHANGED' } });
    expect(handovers.settle).not.toHaveBeenCalled();
  });

  it('books on the next day once today is closed', async () => {
    const { service, days } = build({ closed: true });
    await service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, receivedCash: 5520 });
    expect(days.addHandover).toHaveBeenCalledWith(
      'ag',
      nextDate(indiaDate()),
      expect.anything(),
      expect.anything(),
    );
  });

  it('refuses an empty settlement', async () => {
    const { service } = build({ cash: 0 });
    await expect(
      service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 0, receivedCash: 0 }),
    ).rejects.toMatchObject({ response: { code: 'NOTHING_TO_SETTLE' } });
  });

  it('still succeeds when the notification fails', async () => {
    const { service, notifications } = build();
    notifications.create.mockRejectedValue(new Error('down'));
    await expect(
      service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, receivedCash: 5520 }),
    ).resolves.toMatchObject({ _id: 'h1' });
  });
});

describe('DayCloseService.closeDay', () => {
  it('refuses while an agent still holds cash or waits to be counted', async () => {
    const error = { response: { code: 'AGENTS_NOT_SETTLED' } };
    await expect(build().service.closeDay('ag', 'admin-1', indiaDate())).rejects.toMatchObject(error);
    await expect(
      build({ cash: 0, waiting: [{ agent: 'agent-1' }] }).service.closeDay('ag', 'admin-1', indiaDate()),
    ).rejects.toMatchObject(error);
  });

  it('closes an earlier day even though today has cash out', async () => {
    await expect(build().service.closeDay('ag', 'admin-1', '2020-01-01')).resolves.toMatchObject({
      date: '2020-01-01',
    });
  });

  it('refuses a future day and a day that is already closed', async () => {
    const { service, days } = build({ cash: 0 });
    await expect(service.closeDay('ag', 'admin-1', nextDate(indiaDate()))).rejects.toMatchObject({
      response: { code: 'DAY_NOT_STARTED' },
    });
    days.close.mockResolvedValue(null);
    await expect(service.closeDay('ag', 'admin-1', indiaDate())).rejects.toMatchObject({
      response: { code: 'DAY_ALREADY_CLOSED' },
    });
  });
});

describe('India dates', () => {
  it('changes day at midnight in India, not UTC', () => {
    expect(indiaDate(new Date('2026-12-20T18:29:59Z'))).toBe('2026-12-20');
    expect(indiaDate(new Date('2026-12-20T18:30:00Z'))).toBe('2026-12-21');
    expect(nextDate('2026-12-31')).toBe('2027-01-01');
  });
});
