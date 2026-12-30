import { ManagerApprovalsService } from './manager-approvals.service';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';

function buildService(pendingAction: Record<string, any>) {
  const pendingActions = {
    findByIdScopedOrThrow: jest.fn(async () => pendingAction),
    markDecided: jest.fn(async (): Promise<any> => ({ _id: pendingAction._id })),
    reopen: jest.fn(async () => undefined),
    notifyManagerOfDecision: jest.fn(async () => undefined),
    listForAgency: jest.fn(async () => ({ data: [], total: 0 })),
    onRequested: jest.fn(),
  };
  const auditLog = { record: jest.fn(async () => undefined), listForAgency: jest.fn() };
  const usersService = {
    listByAgency: jest.fn(async () => [
      { _id: 'admin-1', isActive: true },
      { _id: 'admin-2', isActive: false },
    ]),
    findByIdOrThrow: jest.fn(async (id: string) => ({ _id: id, name: `User ${id}`, email: `${id}@x.test` })),
    update: jest.fn(async (id: string, agencyId: string, dto: any) => ({ _id: id, ...dto })),
  };
  const ordersService = {
    placeOrder: jest.fn(async () => ({ _id: 'order-new' })),
    assignDeliveryAgent: jest.fn(async () => ({ _id: 'order-1', status: 'assigned' })),
    confirmPickup: jest.fn(async () => ({ success: true })),
    verifyAdmin: jest.fn(async () => ({ _id: 'order-1', status: 'completed' })),
    cancel: jest.fn(async () => ({ _id: 'order-1', status: 'cancelled' })),
  };
  const warehousesService = {
    transferStock: jest.fn(async () => undefined),
    recordFactoryMovement: jest.fn(async () => ({ warehouse: {}, movement: {} })),
    manualAdjustment: jest.fn(async () => ({ warehouse: {}, movement: {} })),
  };
  const inventoryAdjustmentsService = { adjust: jest.fn(async () => ({ _id: 'adj-1' })) };
  const notificationsService = {
    create: jest.fn(async () => undefined),
    createMany: jest.fn(async () => undefined),
  };

  const service = new ManagerApprovalsService(
    pendingActions as any,
    auditLog as any,
    usersService as any,
    ordersService as any,
    warehousesService as any,
    inventoryAdjustmentsService as any,
    notificationsService as any,
  );
  return {
    service,
    pendingActions,
    auditLog,
    usersService,
    ordersService,
    warehousesService,
    inventoryAdjustmentsService,
    notificationsService,
  };
}

const admin = { userId: 'admin-1', role: Role.ADMIN, agencyId: 'agency-1', email: 'admin@x.test' };

describe('ManagerApprovalsService — two answers at the same moment', () => {
  const waiting = {
    _id: 'pma-1',
    agency: 'agency-1',
    manager: 'manager-1',
    managerName: 'Manager One',
    permission: ManagerPermissionKey.CANCEL_ORDER,
    targetType: 'order',
    targetId: 'order-1',
    summary: 'Cancel order',
    payload: { orderId: 'order-1', actorId: 'manager-1' },
    status: 'pending',
  };

  it('does nothing for the second one', async () => {
    const { service, pendingActions, ordersService, notificationsService } = buildService(waiting);
    pendingActions.markDecided.mockResolvedValue(null);
    const late = { response: { code: 'MANAGER_ACTION_ALREADY_DECIDED' } };
    await expect(service.approve('agency-1', 'pma-1', admin as any)).rejects.toMatchObject(late);
    await expect(service.reject('agency-1', 'pma-1', admin as any)).rejects.toMatchObject(late);
    expect(ordersService.cancel).not.toHaveBeenCalled();
    expect(notificationsService.create).not.toHaveBeenCalled();
  });

  it('waits again when what was approved cannot be done', async () => {
    const { service, pendingActions, ordersService } = buildService(waiting);
    ordersService.cancel.mockRejectedValue(new Error('too late'));
    await expect(service.approve('agency-1', 'pma-1', admin as any)).rejects.toThrow('too late');
    expect(pendingActions.reopen).toHaveBeenCalledWith('pma-1');
  });
});

describe('ManagerApprovalsService.approve — replay dispatch', () => {
  it('replays cancelOrder against OrdersService.cancel with the original manager as actor', async () => {
    const pendingAction = {
      _id: 'pma-1',
      agency: 'agency-1',
      manager: 'manager-1',
      managerName: 'Manager One',
      permission: ManagerPermissionKey.CANCEL_ORDER,
      targetType: 'order',
      targetId: 'order-1',
      summary: 'Cancel order #ABC123',
      payload: { orderId: 'order-1', actorId: 'manager-1', reason: 'Wrong order', returnToWarehouse: false },
      status: 'pending',
    };
    const { service, ordersService, pendingActions, auditLog } = buildService(pendingAction);

    const result = await service.approve('agency-1', 'pma-1', admin as any);

    expect(ordersService.cancel).toHaveBeenCalledWith(
      'agency-1',
      'order-1',
      'manager-1',
      expect.objectContaining({ userId: 'manager-1', role: Role.MANAGER }),
      true,
      'Wrong order',
      false,
    );
    expect(result).toEqual({ _id: 'order-1', status: 'cancelled' });
    expect(pendingActions.markDecided).toHaveBeenCalledWith('pma-1', 'approved', 'admin-1', 'User admin-1');
    expect(auditLog.record).toHaveBeenCalledWith(expect.objectContaining({ status: 'approved' }));
  });

  it('rejects re-deciding an already-decided action', async () => {
    const pendingAction = {
      _id: 'pma-2',
      agency: 'agency-1',
      manager: 'manager-1',
      permission: ManagerPermissionKey.CANCEL_ORDER,
      payload: { orderId: 'order-1', actorId: 'manager-1' },
      status: 'approved',
    };
    const { service } = buildService(pendingAction);

    await expect(service.approve('agency-1', 'pma-2', admin as any)).rejects.toThrow(
      'This request was already decided.',
    );
  });

  it('replays adjustWarehouseInventory transfer sub-variant against WarehousesService.transferStock', async () => {
    const pendingAction = {
      _id: 'pma-3',
      agency: 'agency-1',
      manager: 'manager-1',
      permission: ManagerPermissionKey.ADJUST_WAREHOUSE_INVENTORY,
      targetType: 'warehouse',
      targetId: 'wh-1',
      payload: {
        warehouseActionType: 'transfer',
        fromWarehouseId: 'wh-1',
        toWarehouseId: 'wh-2',
        changes: { filled: { '14.2': 5 } },
        recordedBy: 'manager-1',
      },
      status: 'pending',
    };
    const { service, warehousesService } = buildService(pendingAction);

    await service.approve('agency-1', 'pma-3', admin as any);

    expect(warehousesService.transferStock).toHaveBeenCalledWith(
      'wh-1',
      'wh-2',
      'agency-1',
      { filled: { '14.2': 5 } },
      'manager-1',
      expect.objectContaining({ userId: 'manager-1', role: Role.MANAGER }),
      true,
    );
  });

  it('replays editProfile against UsersService.update', async () => {
    const pendingAction = {
      _id: 'pma-4',
      agency: 'agency-1',
      manager: 'manager-1',
      permission: ManagerPermissionKey.EDIT_PROFILE,
      targetType: 'user',
      targetId: 'target-1',
      payload: { id: 'target-1', dto: { name: 'New Name' } },
      status: 'pending',
    };
    const { service, usersService } = buildService(pendingAction);

    await service.approve('agency-1', 'pma-4', admin as any);

    expect(usersService.update).toHaveBeenCalledWith(
      'target-1',
      'agency-1',
      { name: 'New Name' },
      expect.objectContaining({ userId: 'manager-1', role: Role.MANAGER }),
      true,
    );
  });
});

describe('ManagerApprovalsService.reject', () => {
  it('marks rejected and notifies the manager without replaying anything', async () => {
    const pendingAction = {
      _id: 'pma-5',
      agency: 'agency-1',
      manager: 'manager-1',
      managerName: 'Manager One',
      permission: ManagerPermissionKey.CANCEL_ORDER,
      targetType: 'order',
      targetId: 'order-1',
      summary: 'Cancel order #ABC123',
      payload: { orderId: 'order-1', actorId: 'manager-1' },
      status: 'pending',
    };
    const { service, ordersService, pendingActions } = buildService(pendingAction);

    const result = await service.reject('agency-1', 'pma-5', admin as any, 'Not needed');

    expect(ordersService.cancel).not.toHaveBeenCalled();
    expect(pendingActions.markDecided).toHaveBeenCalledWith(
      'pma-5',
      'rejected',
      'admin-1',
      'User admin-1',
      'Not needed',
    );
    expect(result).toEqual({ success: true });
  });
});

describe('ManagerApprovalsService: a new request', () => {
  const request = { _id: 'pma-1', agency: 'agency-1', managerName: 'Asha', summary: 'Cancel order #12' };

  it("tells the agency's active admins, and a failure goes no further", async () => {
    const { service, pendingActions, usersService, notificationsService } = buildService({});
    service.onModuleInit();
    const announce = pendingActions.onRequested.mock.calls[0][0] as (action: object) => void;
    announce(request);
    await new Promise(setImmediate);
    expect(usersService.listByAgency).toHaveBeenCalledWith('agency-1', Role.ADMIN);
    expect(notificationsService.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ recipientId: 'admin-1', message: 'Asha: Cancel order #12' }),
    ]);

    jest.spyOn(service['logger'], 'warn').mockImplementation();
    usersService.listByAgency.mockRejectedValueOnce(new Error('no database'));
    expect(() => announce(request)).not.toThrow();
    await new Promise(setImmediate);
  });
});
