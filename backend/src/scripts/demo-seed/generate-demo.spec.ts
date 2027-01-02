import { DEMO_DAYS, DemoData, generateDemo, toNotes } from './generate-demo';

const options = { agencyId: 'demo-gas', agencyName: 'Demo', emailDomain: 'demo.test' };
const at = (iso: string) => ({ ...options, now: new Date(iso) });

function sum(maps: Record<string, number>[]): Record<string, number> {
  const total: Record<string, number> = {};
  for (const map of maps)
    for (const [type, qty] of Object.entries(map)) total[type] = (total[type] ?? 0) + qty;
  return Object.fromEntries(Object.entries(total).filter(([, qty]) => qty !== 0));
}

// An afternoon, just after midnight in India, and a Sunday.
describe.each(['2026-12-22T09:30:00Z', '2026-12-21T18:40:00Z', '2026-12-20T06:00:00Z'])(
  'generateDemo at %s',
  (iso) => {
    const input = at(iso);
    const demo: DemoData = generateDemo(input);
    const byRole = (role: string) => demo.users.filter((user) => user.role === role);
    const lists = Object.entries(demo).filter(([, value]) => Array.isArray(value)) as [string, any[]][];

    it('has the agency from the plan: 2 godowns, 4 agents, 80 customers, 60 days', () => {
      expect(demo.warehouses).toHaveLength(2);
      expect([byRole('admin'), byRole('delivery_agent'), byRole('consumer')].map((l) => l.length)).toEqual([
        1, 4, 80,
      ]);
      expect(new Set(demo.users.map((user) => user.email)).size).toBe(85);
      expect(demo.orders.length).toBeGreaterThan(250);
      const first = Math.min(...demo.orders.map((order) => +order.createdAt));
      expect((+input.now - first) / 86_400_000).toBeGreaterThan(DEMO_DAYS - 3);
    });

    it('writes only its own agency, with ids the app can continue from', () => {
      for (const [name, docs] of lists) {
        expect(new Set(docs.map((doc) => doc._id)).size).toBe(docs.length);
        if (name === 'counters') continue;
        expect(docs.every((doc) => doc.agency === 'demo-gas' && doc._id.startsWith('demo-gas-'))).toBe(true);
      }
      const orders = demo.counters.find((counter) => counter._id === 'demo-gas:o');
      expect(orders?.seq).toBe(demo.orders.length);
    });

    it('never writes a time in the future, and keeps every order in sequence', () => {
      const times = JSON.stringify(demo).match(/\d{4}-\d\d-\d\dT[\d:.]+Z/g)!;
      expect(times.every((time) => new Date(time) <= input.now)).toBe(true);
      for (const order of demo.orders) {
        const events = demo.orderEvents
          .filter((event) => event.order === order._id)
          .map((event) => +event.createdAt);
        expect(events).toEqual([...events].sort((a, b) => a - b));
      }
    });

    it('stock matches the movements and never goes below zero', () => {
      for (const warehouse of demo.warehouses) {
        const moves = demo.factoryMovements.filter((move) => move.warehouse === warehouse._id);
        expect(sum(moves.map((move) => move.filledChange))).toEqual(sum([warehouse.filledStock]));
        expect(sum(moves.map((move) => move.emptyChange))).toEqual(sum([warehouse.emptyStock]));
        const running: Record<string, number> = {};
        for (const move of moves) {
          for (const [type, qty] of Object.entries(move.filledChange as Record<string, number>)) {
            running[type] = (running[type] ?? 0) + qty;
            expect(running[type]).toBeGreaterThanOrEqual(0);
          }
        }
      }
    });

    it('has at the factory what was sent and did not come back', () => {
      const atFactory = sum(demo.factoryMovements.map((move) => move.factoryChange));
      expect(sum([demo.factoryStock.quantities])).toEqual(atFactory);
      expect(Object.values(atFactory).every((qty) => qty >= 0)).toBe(true);
    });

    it('no cylinder appears or disappears between a truck and a customer', () => {
      for (const customer of byRole('consumer')) {
        const net = sum(
          demo.cylinderTransactions.flatMap((move) => {
            if (move.to === customer._id) return [move.cylinders];
            if (move.from !== customer._id) return [];
            return [
              Object.fromEntries(
                Object.entries(move.cylinders).map(([type, qty]) => [type, -(qty as number)]),
              ),
            ];
          }),
        );
        for (const [type, held] of Object.entries(customer.emptyInventory as Record<string, number>)) {
          const heldAtStart = held - (net[type] ?? 0);
          expect(heldAtStart).toBeGreaterThanOrEqual(1);
          expect(heldAtStart).toBeLessThanOrEqual(4);
        }
      }
      for (const agent of byRole('delivery_agent')) {
        const loaded = demo.orders.filter(
          (order) => order.deliveryAgent === agent._id && ['pickedup', 'in-transit'].includes(order.status),
        );
        expect(sum([agent.filledInventory])).toEqual(sum(loaded.map((order) => order.quantity)));
      }
    });

    it('khata balances match their entries and stay within the limit', () => {
      for (const customer of byRole('consumer')) {
        const entries = demo.ledgerEntries.filter((entry) => entry.customer === customer._id);
        expect(entries.reduce((total, entry) => total + entry.amount, 0)).toBe(customer.udharBalanceCache);
        expect(entries.at(-1)?.balanceAfter ?? 0).toBe(customer.udharBalanceCache);
        expect(customer.udharBalanceCache).toBeGreaterThanOrEqual(0);
        expect(customer.udharBalanceCache).toBeLessThanOrEqual(customer.udharLimit);
      }
      expect(byRole('consumer').filter((c) => c.udharBalanceCache > 0).length).toBeGreaterThan(5);
    });

    it('every past rupee of cash was counted, and only today is still with the agents', () => {
      const cash = demo.orders.flatMap((order) => order.paymentHistory).filter((p) => p.method === 'cash');
      for (const handover of demo.handovers) {
        const paid = cash
          .filter((p) => p.handover === handover._id)
          .reduce((total, p) => total + p.amount, 0);
        expect(paid).toBe(handover.expectedCash);
        const notes = Object.entries(handover.countedNotes as Record<string, number>);
        expect(notes.reduce((total, [value, n]) => total + Number(value) * n, 0)).toBe(handover.countedCash);
        expect(handover.countedCash === handover.expectedCash).toBe(handover.reason === null);
      }
      const lastClose = Math.max(...demo.businessDays.map((day) => +day.closedAt));
      expect(cash.filter((p) => p.handover === null).every((p) => +p.collectedAt > lastClose)).toBe(true);
    });

    it('shows every step of the work today', () => {
      const open = demo.orders.map((order) => order.status).filter((status) => status !== 'completed');
      for (const status of ['pending', 'assigned', 'pickedup', 'in-transit', 'delivered'])
        expect(open).toContain(status);
    });

    it('leaves agent 1 with deliveries to show', () => {
      const [first] = byRole('delivery_agent');
      const mine = demo.orders.filter(
        (order) => order.deliveryAgent === first._id && order.status !== 'completed',
      );
      expect(mine.map((order) => order.status)).toEqual(
        expect.arrayContaining(['assigned', 'assigned', 'pickedup', 'in-transit']),
      );
    });

    it('has expenses, and pays salaries once a month', () => {
      const salaries = demo.expenses.filter((expense) => expense.category === 'salary');
      expect(salaries.length).toBeGreaterThan(0);
      expect(new Set(salaries.map((expense) => expense.date.slice(0, 7))).size).toBe(salaries.length);
      expect(demo.expenses.some((expense) => expense.category === 'cylinders')).toBe(true);
    });

    it('is the same every time', () => expect(generateDemo(input)).toEqual(demo));
  },
);

it('counts an amount in notes', () => {
  expect(toNotes(2870)).toEqual({ '500': 5, '200': 1, '100': 1, '50': 1, '20': 1 });
});
