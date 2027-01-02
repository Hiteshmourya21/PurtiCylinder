import { FactoryMovementType } from '../../common/enums/ledger.enum';
import { WarehousesService } from './warehouses.service';

const refused = (code: string) => ({ response: { code } });

function build(atFactory: Record<string, number> = {}) {
  const warehouse = {
    _id: 'w1',
    agency: 'ag1',
    filledStock: { '19': 5 },
    emptyStock: { '19': 10 },
    faultyStock: {},
  };
  const warehouses = {
    findById: jest.fn(async () => warehouse),
    setStock: jest.fn(async (_id: string, data: object, _ctx?: unknown) => ({ ...warehouse, ...data })),
  };
  const movements = { create: jest.fn(async (data: any, _ctx?: unknown) => data) };
  const factory = {
    get: jest.fn(async () => ({ ...atFactory })),
    set: jest.fn(async (_agencyId: string, _quantities: object, _ctx?: unknown) => {}),
  };
  const unitOfWork = { runInTransaction: jest.fn(async (work: any) => work('ctx')) };
  const service = new WarehousesService(
    warehouses as never,
    movements as never,
    factory as never,
    {} as never,
    {} as never,
    unitOfWork as never,
  );
  const exchange = (type: any, quantities: Record<string, number>) =>
    service.recordFactoryMovement({ agencyId: 'ag1', warehouseId: 'w1', type, quantities, recordedBy: 'o1' });
  const written = () => movements.create.mock.calls[0][0];
  return { service, warehouses, factory, movements, exchange, written };
}

describe('WarehousesService: cylinders at the factory', () => {
  it('remembers empties sent for refill until they come back', async () => {
    const sent = build({ '19': 2 });
    await sent.exchange(FactoryMovementType.EMPTY_OUT, { '19': 6 });
    expect(sent.factory.set).toHaveBeenCalledWith('ag1', { '19': 8 }, 'ctx');
    expect(sent.warehouses.setStock).toHaveBeenCalledWith(
      'w1',
      { filledStock: { '19': 5 }, emptyStock: { '19': 4 } },
      'ctx',
    );

    const back = build({ '19': 8 });
    await back.exchange(FactoryMovementType.FILLED_IN, { '19': 6 });
    expect(back.factory.set).toHaveBeenCalledWith('ag1', { '19': 2 }, 'ctx');
    expect(back.written()).toMatchObject({ filledChange: { '19': 6 }, factoryChange: { '19': -6 } });
  });

  it('accepts more than was sent, without going below zero', async () => {
    const { exchange, factory, written } = build({ '19': 2 });
    await exchange(FactoryMovementType.FILLED_IN, { '19': 6, '5': 3 });
    expect(factory.set).toHaveBeenCalledWith('ag1', { '19': 0 }, 'ctx');
    expect(written().factoryChange).toEqual({ '19': -2 });
  });

  it('refuses anything but whole cylinders', async () => {
    const wrong: Record<string, number>[] = [{}, { '19': 0 }, { '19': -4 }, { '19': 1.5 }];
    for (const quantities of wrong) {
      const { exchange, movements } = build();
      await expect(exchange(FactoryMovementType.EMPTY_OUT, quantities)).rejects.toMatchObject(
        refused('INVALID_CYLINDER_QUANTITY'),
      );
      expect(movements.create).not.toHaveBeenCalled();
    }
  });
});

describe('WarehousesService: buying and giving back', () => {
  it('adds bought cylinders as they arrive, with what was paid', async () => {
    const { service, written, factory } = build();
    const dto = {
      quantities: { '19': 20 },
      arriveAs: 'filled' as const,
      cylinderCost: 40000,
      gasCost: 30000,
    };
    await service.buyCylinders('ag1', 'w1', 'o1', dto);
    expect(written()).toMatchObject({
      type: 'purchased',
      filledChange: { '19': 20 },
      emptyChange: {},
      cost: { cylinders: 40000, gas: 30000, other: 0 },
    });
    expect(factory.set).not.toHaveBeenCalled();
  });

  it('takes given-back empties out of stock, and never more than there are', async () => {
    const { service, written } = build();
    await service.giveBackCylinders('ag1', 'w1', 'o1', { quantities: { '19': 4 }, refund: 5000 });
    expect(written()).toMatchObject({ type: 'given_back', emptyChange: { '19': -4 }, refund: 5000 });
    await expect(
      build().service.giveBackCylinders('ag1', 'w1', 'o1', { quantities: { '19': 11 } }),
    ).rejects.toMatchObject(refused('INSUFFICIENT_STOCK'));
  });

  it("never touches another agency's warehouse", async () => {
    const { service, movements } = build();
    await expect(
      service.giveBackCylinders('ag2', 'w1', 'o2', { quantities: { '19': 1 } }),
    ).rejects.toMatchObject(refused('WAREHOUSE_NOT_IN_AGENCY'));
    expect(movements.create).not.toHaveBeenCalled();
  });
});
