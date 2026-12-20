import { Role } from '../../common/enums/role.enum';
import { indiaDate, nextDate } from '../../common/utils/india-date.util';
import { DayCloseService } from './day-close.service';
import { countNotes } from './util/notes.util';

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
  };
  const orders = { moveEmptiesToWarehouse: jest.fn(async () => undefined) };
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
    orders as any,
    users as any,
    notifications as any,
    { runInTransaction: (work: any) => work(ctx) } as any,
  );
  return { service, handovers, days, agentCash, orders, users, notifications, ctx };
}

const full = { '500': 11, '20': 1 }; // 5520

describe('countNotes', () => {
  it('adds up notes and drops zeros', () => {
    expect(countNotes({ '500': 2, '100': 0, '5': 3 })).toEqual({ notes: { '500': 2, '5': 3 }, total: 1015 });
  });

  it.each([{ '7': 1 }, { '500': 1.5 }, { '500': -1 }, { '500': '2' }, { __proto__x: 1 }])(
    'refuses %j',
    (notes) => {
      expect(() => countNotes(notes)).toThrow(/whole numbers/);
    },
  );
});

describe('DayCloseService.settle', () => {
  it('settles a matching count and marks the payments as counted in the same transaction', async () => {
    const { service, handovers, days, agentCash, ctx } = build();
    await service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, notes: full });
    expect(handovers.settle).toHaveBeenCalledWith(
      expect.objectContaining({ expectedCash: 5520, countedCash: 5520, reason: null, date: indiaDate() }),
      ctx,
    );
    expect(agentCash.markCounted).toHaveBeenCalledWith('ag', 'agent-1', 'h1', ctx);
    expect(days.addHandover).toHaveBeenCalledWith('ag', indiaDate(), { expected: 5520, counted: 5520 }, ctx);
  });

  it('needs a reason when the count differs', async () => {
    const { service, agentCash } = build();
    const dto = { agentId: 'agent-1', expectedCash: 5520, notes: { '500': 11 } };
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
      service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, notes: full }),
    ).rejects.toMatchObject({ response: { code: 'HANDOVER_AMOUNT_CHANGED' } });
    expect(handovers.settle).not.toHaveBeenCalled();
  });

  it('books on the next day once today is closed', async () => {
    const { service, days } = build({ closed: true });
    await service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, notes: full });
    expect(days.addHandover).toHaveBeenCalledWith(
      'ag',
      nextDate(indiaDate()),
      expect.anything(),
      expect.anything(),
    );
  });

  it('moves the empties in the same transaction, and needs a godown for them', async () => {
    const { service, orders, ctx } = build();
    const dto = { agentId: 'agent-1', expectedCash: 5520, notes: full, empties: { '19': 3, '5': 0 } };
    await expect(service.settle('ag', 'admin-1', dto)).rejects.toMatchObject({
      response: { code: 'WAREHOUSE_REQUIRED' },
    });
    await service.settle('ag', 'admin-1', { ...dto, warehouseId: 'w1' });
    expect(orders.moveEmptiesToWarehouse).toHaveBeenCalledWith(
      'ag',
      'agent-1',
      'w1',
      { '19': 3 },
      'admin-1',
      ctx,
    );
  });

  it('refuses an empty settlement', async () => {
    const { service } = build({ cash: 0 });
    await expect(
      service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 0, notes: {} }),
    ).rejects.toMatchObject({ response: { code: 'NOTHING_TO_SETTLE' } });
  });

  it('still succeeds when the notification fails', async () => {
    const { service, notifications } = build();
    notifications.create.mockRejectedValue(new Error('down'));
    await expect(
      service.settle('ag', 'admin-1', { agentId: 'agent-1', expectedCash: 5520, notes: full }),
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
