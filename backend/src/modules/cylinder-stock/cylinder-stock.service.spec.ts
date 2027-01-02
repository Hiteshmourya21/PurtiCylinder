import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { CylinderStockService } from './cylinder-stock.service';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 20, 10, minute));
const period = { from: at(0), to: at(59) };
const north = { _id: 'w1', name: 'North' };
const ravi = { _id: 'a1', name: 'Ravi' };
const asha = { _id: 'c1', name: 'Asha' };

function build(over: { movements?: object[]; deliveries?: object[]; corrections?: object[] } = {}) {
  const warehouses = {
    listByAgency: jest.fn(async () => [
      { filledStock: { '19': 10 }, emptyStock: { '19': 4 }, faultyStock: { '19': 1 } },
      { filledStock: { '19': 5, '14.2': 2 }, emptyStock: {} },
    ]),
    getAtFactory: jest.fn(async () => ({ '19': 20, '5': 0 })),
    getBoughtAndGivenBack: jest.fn(async () => ({ bought: { '19': 60 }, givenBack: { '19': 3 } })),
    listMovementFeed: jest.fn(async () => over.movements ?? []),
  };
  const users = {
    listByAgency: jest.fn(async () => [
      { ...ravi, filledInventory: { '19': 3 }, emptyInventory: { '19': 2 } },
      { _id: 'a2', name: 'Idle', filledInventory: { '19': 0 } },
    ]),
    sumCustomerCylinders: jest.fn(async () => ({
      byType: { '19': 12 },
      holders: 1,
      top: [{ ...asha, quantities: { '19': 12 } }],
    })),
  };
  const orders = { listCylinderFeed: jest.fn(async () => over.deliveries ?? []) };
  const adjustments = { listFeed: jest.fn(async () => over.corrections ?? []) };
  const service = new CylinderStockService(
    warehouses as never,
    users as never,
    orders as never,
    adjustments as never,
  );
  return { service, warehouses, orders, adjustments };
}

const movement = (type: FactoryMovementType, over: object = {}) => ({
  _id: `fm-${type}`,
  orderedAt: at(5),
  type,
  warehouse: north,
  relatedWarehouse: null,
  relatedAgent: null,
  relatedOrder: null,
  recordedBy: { _id: 'o1', name: 'Owner' },
  filledChange: {},
  emptyChange: {},
  ...over,
});

describe('CylinderStockService.getOverview', () => {
  it('counts every cylinder once, wherever it is', async () => {
    const { types, agents, customerCount } = await build().service.getOverview('ag1');
    expect(types.map(({ type, total }) => [type, total])).toEqual([
      ['14.2', 2],
      ['19', 57],
    ]);
    expect(types[1]).toMatchObject({
      warehouses: { filled: 15, empty: 4, faulty: 1 },
      trucks: { filled: 3, empty: 2, faulty: 0 },
      customers: 12,
      factory: 20,
      bought: 60,
      givenBack: 3,
    });
    expect(agents.map((agent) => agent.name)).toEqual(['Ravi']);
    expect(customerCount).toBe(1);
  });
});

describe('CylinderStockService.listHistory', () => {
  it('says from where to where, newest first', async () => {
    const { service } = build({
      movements: [
        movement(FactoryMovementType.EMPTY_OUT, { emptyChange: { '19': -6 }, orderedAt: at(9) }),
        movement(FactoryMovementType.ORDER_DISPATCH, { filledChange: { '19': -2 }, relatedAgent: ravi }),
        movement(FactoryMovementType.MANUAL_ADJUSTMENT, { filledChange: { '19': -1 }, orderedAt: at(1) }),
      ],
      deliveries: [
        {
          _id: 'ct1',
          createdAt: at(7),
          type: 'drop',
          from: ravi,
          to: asha,
          cylinders: { '19': 2 },
          order: 'or1',
        },
        {
          _id: 'ct2',
          createdAt: at(6),
          type: 'pickup',
          from: asha,
          to: ravi,
          cylinders: { '19': 1 },
          order: null,
          approvedBy: { _id: 'o1', name: 'Owner' },
        },
      ],
    });
    const { data, hasMore } = await service.listHistory('ag1', period);
    expect(hasMore).toBe(false);
    expect(data.map((row) => row.approvedBy?.name)).toEqual([
      undefined,
      undefined,
      'Owner',
      undefined,
      undefined,
    ]);
    expect(
      data.map(({ type, from, to, filled, empty }) => [
        type,
        from?.kind,
        to?.kind,
        filled['19'] ?? 0,
        empty['19'] ?? 0,
      ]),
    ).toEqual([
      ['empty_out', 'warehouse', 'factory', 0, 6],
      ['delivered', 'agent', 'customer', 2, 0],
      ['collected', 'customer', 'agent', 0, 1],
      ['order_dispatch', 'warehouse', 'agent', 2, 0],
      ['manual_adjustment', undefined, 'warehouse', -1, 0],
    ]);
  });

  it('asks only the sources a filter needs, and never shows a transfer twice', async () => {
    const all = build();
    await all.service.listHistory('ag1', period);
    const types = (all.warehouses.listMovementFeed.mock.calls[0] as unknown[])[1];
    expect(types).toContain(FactoryMovementType.TRANSFER_OUT);
    expect(types).not.toContain(FactoryMovementType.TRANSFER_IN);

    const customers = build();
    await customers.service.listHistory('ag1', period, { group: 'customers' });
    expect(customers.warehouses.listMovementFeed).not.toHaveBeenCalled();
    expect(customers.adjustments.listFeed).not.toHaveBeenCalled();
    expect(customers.orders.listCylinderFeed).toHaveBeenCalled();

    const oneWarehouse = build();
    await oneWarehouse.service.listHistory('ag1', period, { warehouseId: 'w1' });
    expect(oneWarehouse.orders.listCylinderFeed).not.toHaveBeenCalled();
  });
});
