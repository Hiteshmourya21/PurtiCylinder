import { InventoryAdjustmentsService } from './inventory-adjustments.service';
import { Role } from '../../common/enums/role.enum';

function buildService(overrides: { target?: any; hasFeature?: boolean } = {}) {
  const target = overrides.target ?? {
    _id: 'user-1',
    role: Role.DELIVERY_AGENT,
    filledInventory: { '14.2': 8 },
    emptyInventory: {},
  };

  const adjustments = { create: jest.fn(async (data: any) => ({ _id: 'iva-1', ...data })), list: jest.fn() };
  const agencies = { hasFeature: jest.fn(async () => overrides.hasFeature ?? true) };
  const users = {
    findByIdScopedOrThrow: jest.fn(async () => target),
    setInventory: jest.fn(async () => target),
  };
  const warehouses = {
    findByIdScopedOrThrow: jest.fn(async () => ({ _id: 'w-1', name: 'Main' })),
    recordMovement: jest.fn(async () => ({})),
  };
  const unitOfWork = { runInTransaction: jest.fn((work: any) => work({})) };

  const service = new InventoryAdjustmentsService(
    adjustments as any,
    agencies as any,
    users as any,
    warehouses as any,
    unitOfWork as any,
  );
  return { service, adjustments, agencies, users, warehouses };
}

describe('InventoryAdjustmentsService.adjust', () => {
  it('applies a positive delta and records before/delta/after', async () => {
    const { service, adjustments, users } = buildService();

    await service.adjust('agency-1', {
      targetUserId: 'user-1',
      filledDelta: { '14.2': 2 },
      reason: 'Recount',
      adjustWarehouse: false,
      performedBy: 'admin-1',
    });

    expect(users.setInventory).toHaveBeenCalledWith(
      'user-1',
      { filledInventory: { '14.2': 10 }, emptyInventory: {} },
      {},
    );
    expect(adjustments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: [
          { cylinderType: '14.2', stockType: 'filled', quantityBefore: 8, delta: 2, quantityAfter: 10 },
        ],
        adjustWarehouse: false,
        warehouseId: null,
      }),
      {},
    );
  });

  it('rejects a negative delta that would take stock below zero', async () => {
    const { service } = buildService();

    await expect(
      service.adjust('agency-1', {
        targetUserId: 'user-1',
        filledDelta: { '14.2': -20 },
        reason: 'Correction',
        adjustWarehouse: false,
        performedBy: 'admin-1',
      }),
    ).rejects.toThrow('Not enough filled stock of 14.2 to remove.');
  });

  it('requires a warehouseId when adjustWarehouse is true', async () => {
    const { service } = buildService();

    await expect(
      service.adjust('agency-1', {
        targetUserId: 'user-1',
        filledDelta: { '14.2': 1 },
        reason: 'Transfer',
        adjustWarehouse: true,
        performedBy: 'admin-1',
      }),
    ).rejects.toThrow('Select a warehouse to offset this adjustment against.');
  });

  it('moves the warehouse in the opposite direction when adjustWarehouse is true', async () => {
    const { service, warehouses } = buildService();

    await service.adjust('agency-1', {
      targetUserId: 'user-1',
      filledDelta: { '14.2': 2 },
      reason: 'Restock truck',
      adjustWarehouse: true,
      warehouseId: 'w-1',
      performedBy: 'admin-1',
    });

    expect(warehouses.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({ changes: { filled: { '14.2': -2 }, empty: {} } }),
    );
  });

  it('rejects a target that is neither a delivery agent nor a customer', async () => {
    const { service } = buildService({
      target: { _id: 'user-1', role: Role.ADMIN, filledInventory: {}, emptyInventory: {} },
    });

    await expect(
      service.adjust('agency-1', {
        targetUserId: 'user-1',
        filledDelta: { '14.2': 1 },
        reason: 'Oops',
        adjustWarehouse: false,
        performedBy: 'admin-1',
      }),
    ).rejects.toThrow('Inventory can only be adjusted for a delivery agent or a customer.');
  });

  it('throws when Delivery Pro is not enabled', async () => {
    const { service } = buildService({ hasFeature: false });

    await expect(
      service.adjust('agency-1', {
        targetUserId: 'user-1',
        filledDelta: { '14.2': 1 },
        reason: 'Oops',
        adjustWarehouse: false,
        performedBy: 'admin-1',
      }),
    ).rejects.toThrow('Delivery Pro is not enabled for your agency.');
  });
});
