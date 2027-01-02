import { AgentCashService } from './agent-cash.service';

function build() {
  const orders = {
    listUncountedCash: jest.fn(async () => [{ agentId: 'a1', amount: 500.1 }]),
    markCashCounted: jest.fn(async () => {}),
    sumCollectedByMethod: jest.fn(async () => [
      { agentId: 'a1', method: 'cash', amount: 500 },
      { agentId: null, method: 'upi', amount: 70 },
    ]),
  };
  const ledger = {
    sumUncountedCash: jest.fn(async () => [
      { agentId: 'a1', amount: 200.2 },
      { agentId: 'a2', amount: 30 },
    ]),
    markCashCounted: jest.fn(async () => {}),
    listTakenByAgents: jest.fn(async () => [
      { _id: 'l1', agentId: 'a1' },
      { _id: 'l2', agentId: 'a2' },
      { _id: 'l3', agentId: 'a1' },
    ]),
    sumCollectedByAgents: jest.fn(async () => [{ agentId: 'a1', method: 'cash', amount: 200 }]),
  };
  return { service: new AgentCashService(orders as never, ledger as never), orders, ledger };
}

describe('AgentCashService', () => {
  it('adds udhar cash to order cash', async () => {
    const { service } = build();
    expect(await service.uncountedFor('ag1', 'a1')).toBe(700.3);
    expect([...(await service.uncountedByAgent('ag1'))]).toEqual([
      ['a1', 700.3],
      ['a2', 30],
    ]);
  });

  it('marks both as counted, in the same transaction', async () => {
    const { service, orders, ledger } = build();
    await service.markCounted('ag1', 'a1', 'h1', 'ctx' as never);
    expect(orders.markCashCounted).toHaveBeenCalledWith('ag1', 'a1', 'h1', 'ctx');
    expect(ledger.markCashCounted).toHaveBeenCalledWith('ag1', 'a1', 'h1', 'ctx');
  });

  it('lists for each agent from whom they took udhar, since the Indian day began', async () => {
    const { service, ledger } = build();
    const taken = await service.udharTakenByAgent('ag1', '2026-12-20');
    expect(taken.get('a1')?.map(({ _id }) => _id)).toEqual(['l1', 'l3']);
    expect(taken.get('a2')).toHaveLength(1);
    expect(ledger.listTakenByAgents).toHaveBeenCalledWith('ag1', new Date('2026-12-19T18:30:00.000Z'));
  });

  it('keeps udhar apart in the totals, so a report never adds it twice', async () => {
    const { total, udhar, byAgent } = await build().service.collectedOn('ag1', '2026-12-20');
    expect(total).toMatchObject({ cash: 500, upi: 70 });
    expect(udhar).toMatchObject({ cash: 200, upi: 0 });
    expect(byAgent.get('a1')).toMatchObject({ cash: 700 });
  });
});
