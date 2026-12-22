import { OrdersService } from './orders.service';
import { Role } from '../../common/enums/role.enum';
import { OrderEventType } from './schemas/order-event.schema';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

function asUser(role: Role, userId = 'user-1'): AuthenticatedUser {
  return { userId, role, agencyId: 'agency-1' } as AuthenticatedUser;
}

function buildService(
  orderOverrides: Record<string, any> = {},
  usersOverrides: { requiresApproval?: boolean } = {},
) {
  const requestedSlot = {
    windowStart: new Date('2026-10-01T09:00:00.000Z'),
    windowEnd: new Date('2026-10-01T12:00:00.000Z'),
  };
  const order = {
    _id: 'order-1',
    agency: 'agency-1',
    status: 'pending',
    requestedSlot,
    ...orderOverrides,
  };
  const ordersRepo = {
    findById: jest.fn(async () => order),
    update: jest.fn(async (id: string, patch: any) => ({ ...order, ...patch })),
  };
  const orderEvents = { create: jest.fn(async () => ({})) };
  const usersService = {
    assertManagerAllowed: jest.fn(async () => undefined),
    managerActionRequiresApproval: jest.fn(async () => usersOverrides.requiresApproval ?? false),
    enqueueManagerAction: jest.fn(async () => ({ _id: 'pending-action-1' })),
    recordManagerAudit: jest.fn(async () => undefined),
  };
  const notificationsService = { createMany: jest.fn(async () => {}) };

  const service = new OrdersService(
    ordersRepo as any,
    {} as any, // cylinderTransactions
    orderEvents as any,
    {} as any, // agenciesService
    usersService as any,
    {} as any, // warehousesService
    {} as any, // ledgerService
    notificationsService as any,
    {} as any, // agentSuggestionService
    {} as any, // attendanceService
    {} as any, // unitOfWork
    { issueIfPossible: jest.fn(async () => null) } as any,
  );
  return { service, ordersRepo, orderEvents, usersService, order };
}

describe('OrdersService.confirmSlot', () => {
  it('confirms the requested window as-is when no override is given', async () => {
    const { service, ordersRepo, orderEvents } = buildService();
    const result: any = await service.confirmSlot('agency-1', 'order-1', asUser(Role.ADMIN));

    expect(ordersRepo.update).toHaveBeenCalledWith('order-1', {
      expectedDeliveryBy: new Date('2026-10-01T12:00:00.000Z'),
      slotConfirmedAt: expect.any(Date),
    });
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: OrderEventType.SLOT_CONFIRMED,
        metadata: expect.objectContaining({ adjusted: false }),
      }),
      undefined,
    );
    expect(result.expectedDeliveryBy).toEqual(new Date('2026-10-01T12:00:00.000Z'));
  });

  it('adjusts the window when a different end is passed, and logs it as adjusted', async () => {
    const { service, ordersRepo, orderEvents } = buildService();
    await service.confirmSlot(
      'agency-1',
      'order-1',
      asUser(Role.ADMIN),
      undefined,
      '2026-10-01T14:00:00.000Z',
    );

    expect(ordersRepo.update).toHaveBeenCalledWith('order-1', {
      expectedDeliveryBy: new Date('2026-10-01T14:00:00.000Z'),
      slotConfirmedAt: expect.any(Date),
    });
    expect(orderEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: expect.objectContaining({ adjusted: true }) }),
      undefined,
    );
  });

  it('rejects confirming an order with no requested slot', async () => {
    const { service } = buildService({ requestedSlot: null });
    await expect(service.confirmSlot('agency-1', 'order-1', asUser(Role.ADMIN))).rejects.toThrow(
      'This order has no proposed delivery slot to confirm.',
    );
  });

  it('rejects an adjustment where the resolved end is not after the resolved start', async () => {
    const { service } = buildService();
    await expect(
      service.confirmSlot(
        'agency-1',
        'order-1',
        asUser(Role.ADMIN),
        '2026-10-01T12:00:00.000Z',
        '2026-10-01T10:00:00.000Z',
      ),
    ).rejects.toThrow('The delivery window end must be after its start.');
  });

  it('defers to a PendingManagerAction when the manager needs approval, without updating the order', async () => {
    const { service, ordersRepo, usersService } = buildService({}, { requiresApproval: true });
    const result = await service.confirmSlot('agency-1', 'order-1', asUser(Role.MANAGER, 'manager-1'));

    expect(result).toEqual({ pending: true, pendingActionId: 'pending-action-1' });
    expect(ordersRepo.update).not.toHaveBeenCalled();
    expect(usersService.enqueueManagerAction).toHaveBeenCalledTimes(1);
  });

  it('bypassApprovalGate=true runs immediately even when requiresApproval is on (the replay path)', async () => {
    const { service, ordersRepo } = buildService({}, { requiresApproval: true });
    const result: any = await service.confirmSlot(
      'agency-1',
      'order-1',
      asUser(Role.MANAGER, 'manager-1'),
      undefined,
      undefined,
      true,
    );

    expect(ordersRepo.update).toHaveBeenCalledTimes(1);
    expect(result.expectedDeliveryBy).toEqual(new Date('2026-10-01T12:00:00.000Z'));
  });
});
