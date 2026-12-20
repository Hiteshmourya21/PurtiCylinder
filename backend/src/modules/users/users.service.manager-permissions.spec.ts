import { UsersService } from './users.service';
import { Role } from '../../common/enums/role.enum';
import { ManagerPermissionKey } from '../../common/enums/manager-permission.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

function asUser(role: Role, userId: string): AuthenticatedUser {
  return { userId, role, agencyId: 'agency-1' } as AuthenticatedUser;
}

// hasFeature defaults true — every test here is about manager-permission
// logic, not the managingPro gate itself (that has its own coverage below).
function fakeAgencies(overrides: { limits?: Record<string, number>; hasManagingPro?: boolean } = {}) {
  return {
    getResolvedConfiguration: jest.fn(async () => ({
      limits: { maxManagersPerWarehouse: 1, ...overrides.limits },
    })),
    hasFeature: jest.fn(async () => overrides.hasManagingPro ?? true),
    assertWithinLimit: jest.fn(async () => undefined),
  };
}

function buildService(
  overrides: {
    manager?: Record<string, any>;
    existingManagers?: Record<string, any>[];
    limits?: Record<string, number>;
    hasManagingPro?: boolean;
  } = {},
) {
  const manager = overrides.manager ?? {
    _id: 'manager-1',
    role: Role.MANAGER,
    warehouse: 'warehouse-1',
    managerPermissions: {},
  };
  const usersRepo = {
    findById: jest.fn(async (id: string) =>
      id === manager._id ? manager : { _id: id, role: Role.CONSUMER },
    ),
    listByAgency: jest.fn(async () => overrides.existingManagers ?? []),
    update: jest.fn(async (id: string, patch: any) => ({ _id: id, ...patch })),
    existsByEmail: jest.fn(async () => false),
    createTenantUser: jest.fn(async (data: any) => ({ _id: 'new-user', ...data })),
  };
  const mailService = { sendOnboardingEmail: jest.fn(() => Promise.resolve()) };
  const agenciesService = fakeAgencies(overrides);
  const pendingManagerActions = {
    enqueue: jest.fn(async () => ({ _id: 'pending-action-1' })),
    notifyManagerOfDecision: jest.fn(async () => undefined),
  };
  const auditLog = { record: jest.fn(async () => undefined) };

  const service = new UsersService(
    usersRepo as any,
    mailService as any,
    agenciesService as any,
    pendingManagerActions as any,
    auditLog as any,
  );
  return { service, usersRepo, manager, pendingManagerActions, auditLog };
}

describe('UsersService.hasManagerPermission / assertManagerAllowed', () => {
  it('always allows an admin, regardless of any permission set', async () => {
    const { service } = buildService();
    await expect(
      service.hasManagerPermission(asUser(Role.ADMIN, 'admin-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(true);
  });

  it('denies a manager with no permissions granted', async () => {
    const { service } = buildService();
    await expect(
      service.hasManagerPermission(asUser(Role.MANAGER, 'manager-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(false);
  });

  it('allows a manager only for the specific permission that is enabled', async () => {
    const { service } = buildService({
      manager: {
        _id: 'manager-1',
        role: Role.MANAGER,
        managerPermissions: {
          [ManagerPermissionKey.CANCEL_ORDER]: { enabled: true, requiresApproval: false },
        },
      },
    });
    await expect(
      service.hasManagerPermission(asUser(Role.MANAGER, 'manager-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(true);
    await expect(
      service.hasManagerPermission(asUser(Role.MANAGER, 'manager-1'), ManagerPermissionKey.ASSIGN_ORDER),
    ).resolves.toBe(false);
  });

  it('denies any other role entirely', async () => {
    const { service } = buildService();
    await expect(
      service.hasManagerPermission(asUser(Role.DELIVERY_AGENT, 'agent-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(false);
    await expect(
      service.hasManagerPermission(asUser(Role.CONSUMER, 'consumer-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(false);
  });

  it('assertManagerAllowed throws with a stable error code when denied', async () => {
    const { service } = buildService();
    await expect(
      service.assertManagerAllowed(asUser(Role.MANAGER, 'manager-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).rejects.toThrow('You do not have permission to do this.');
  });

  it('assertManagerAllowed resolves without throwing when allowed', async () => {
    const { service } = buildService({
      manager: {
        _id: 'manager-1',
        role: Role.MANAGER,
        managerPermissions: {
          [ManagerPermissionKey.CANCEL_ORDER]: { enabled: true, requiresApproval: false },
        },
      },
    });
    await expect(
      service.assertManagerAllowed(asUser(Role.MANAGER, 'manager-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBeUndefined();
  });

  it('denies a permitted manager the moment managingPro is off, without re-touching their stored permissions', async () => {
    const { service } = buildService({
      manager: {
        _id: 'manager-1',
        role: Role.MANAGER,
        managerPermissions: {
          [ManagerPermissionKey.CANCEL_ORDER]: { enabled: true, requiresApproval: false },
        },
      },
      hasManagingPro: false,
    });
    await expect(
      service.hasManagerPermission(asUser(Role.MANAGER, 'manager-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(false);
  });
});

describe('UsersService.managerActionRequiresApproval', () => {
  it('is false for admin regardless of any stored setting', async () => {
    const { service } = buildService();
    await expect(
      service.managerActionRequiresApproval(asUser(Role.ADMIN, 'admin-1'), ManagerPermissionKey.CANCEL_ORDER),
    ).resolves.toBe(false);
  });

  it('is false for a manager whose grant has requiresApproval off', async () => {
    const { service } = buildService({
      manager: {
        _id: 'manager-1',
        role: Role.MANAGER,
        managerPermissions: {
          [ManagerPermissionKey.CANCEL_ORDER]: { enabled: true, requiresApproval: false },
        },
      },
    });
    await expect(
      service.managerActionRequiresApproval(
        asUser(Role.MANAGER, 'manager-1'),
        ManagerPermissionKey.CANCEL_ORDER,
      ),
    ).resolves.toBe(false);
  });

  it('is true for a manager whose grant has requiresApproval on', async () => {
    const { service } = buildService({
      manager: {
        _id: 'manager-1',
        role: Role.MANAGER,
        managerPermissions: {
          [ManagerPermissionKey.CANCEL_ORDER]: { enabled: true, requiresApproval: true },
        },
      },
    });
    await expect(
      service.managerActionRequiresApproval(
        asUser(Role.MANAGER, 'manager-1'),
        ManagerPermissionKey.CANCEL_ORDER,
      ),
    ).resolves.toBe(true);
  });
});

describe('UsersService.update — 2-step verification deferral', () => {
  it('defers instead of updating when editProfile requires approval, and never touches the repository', async () => {
    const usersRepo = {
      findById: jest.fn(async (id: string) =>
        id === 'manager-1'
          ? {
              _id: 'manager-1',
              role: Role.MANAGER,
              managerPermissions: {
                [ManagerPermissionKey.EDIT_PROFILE]: { enabled: true, requiresApproval: true },
              },
            }
          : { _id: id, role: Role.CONSUMER, agency: 'agency-1', name: 'Target Consumer' },
      ),
      update: jest.fn(),
      listByAgency: jest.fn(async () => []),
    };
    const agenciesService = { hasFeature: jest.fn(async () => true) };
    const pendingManagerActions = {
      enqueue: jest.fn(async () => ({ _id: 'pending-1' })),
      notifyManagerOfDecision: jest.fn(async () => undefined),
    };
    const auditLog = { record: jest.fn(async () => undefined) };
    const service = new UsersService(
      usersRepo as any,
      {} as any,
      agenciesService as any,
      pendingManagerActions as any,
      auditLog as any,
    );

    const result = await service.update(
      'target-1',
      'agency-1',
      { name: 'New Name' } as any,
      asUser(Role.MANAGER, 'manager-1'),
    );

    expect(result).toEqual({ pending: true, pendingActionId: 'pending-1' });
    expect(usersRepo.update).not.toHaveBeenCalled();
    expect(pendingManagerActions.enqueue).toHaveBeenCalledTimes(1);
    expect(auditLog.record).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'pending_approval', permission: ManagerPermissionKey.EDIT_PROFILE }),
    );
  });

  it('bypassApprovalGate=true runs the update immediately even when requiresApproval is on (the replay path)', async () => {
    const usersRepo = {
      findById: jest.fn(async (id: string) =>
        id === 'manager-1'
          ? {
              _id: 'manager-1',
              role: Role.MANAGER,
              managerPermissions: {
                [ManagerPermissionKey.EDIT_PROFILE]: { enabled: true, requiresApproval: true },
              },
            }
          : { _id: id, role: Role.CONSUMER, agency: 'agency-1', name: 'Target Consumer' },
      ),
      update: jest.fn(async (id: string, patch: any) => ({ _id: id, ...patch })),
    };
    const agenciesService = { hasFeature: jest.fn(async () => true) };
    const pendingManagerActions = { enqueue: jest.fn(), notifyManagerOfDecision: jest.fn() };
    const auditLog = { record: jest.fn(async () => undefined) };
    const service = new UsersService(
      usersRepo as any,
      {} as any,
      agenciesService as any,
      pendingManagerActions as any,
      auditLog as any,
    );

    const result = await service.update(
      'target-1',
      'agency-1',
      { name: 'New Name' } as any,
      asUser(Role.MANAGER, 'manager-1'),
      true,
    );

    expect(result).toEqual({ _id: 'target-1', name: 'New Name' });
    expect(pendingManagerActions.enqueue).not.toHaveBeenCalled();
    expect(auditLog.record).toHaveBeenCalledWith(expect.objectContaining({ status: 'completed' }));
  });
});

describe('UsersService.update — manager restrictions', () => {
  it('rejects a manager editing another manager/admin profile', async () => {
    const usersRepoWithAdminTarget = {
      findById: jest.fn(async () => ({ _id: 'admin-2', role: Role.ADMIN, agency: 'agency-1' })),
      update: jest.fn(),
    };
    const s = new UsersService(
      usersRepoWithAdminTarget as any,
      {} as any,
      fakeAgencies() as any,
      {} as any,
      {} as any,
    );
    await expect(
      s.update('admin-2', 'agency-1', { name: 'New Name' }, asUser(Role.MANAGER, 'manager-1')),
    ).rejects.toThrow('A manager can only edit customer or delivery-agent profiles.');
  });

  it('rejects a manager attempting to set an admin-only restricted field', async () => {
    const usersRepo = {
      findById: jest.fn(async () => ({ _id: 'customer-1', role: Role.CONSUMER, agency: 'agency-1' })),
      update: jest.fn(),
    };
    const s = new UsersService(usersRepo as any, {} as any, fakeAgencies() as any, {} as any, {} as any);
    await expect(
      s.update('customer-1', 'agency-1', { udharLimit: 5000 }, asUser(Role.MANAGER, 'manager-1')),
    ).rejects.toThrow('You do not have permission to do this.');
  });

  it("requires editProfile for a manager updating a customer's name", async () => {
    const usersRepo = {
      findById: jest.fn(async (id: string) =>
        id === 'manager-1'
          ? { _id: 'manager-1', role: Role.MANAGER, managerPermissions: {} }
          : { _id: 'customer-1', role: Role.CONSUMER, agency: 'agency-1' },
      ),
      update: jest.fn(),
    };
    const s = new UsersService(usersRepo as any, {} as any, fakeAgencies() as any, {} as any, {} as any);
    await expect(
      s.update('customer-1', 'agency-1', { name: 'New Name' }, asUser(Role.MANAGER, 'manager-1')),
    ).rejects.toThrow('You do not have permission to do this.');
  });

  it("requires updateCustomerLocation (not editProfile) for a manager updating only a customer's location", async () => {
    const usersRepo = {
      findById: jest.fn(async (id: string) =>
        id === 'manager-1'
          ? {
              _id: 'manager-1',
              role: Role.MANAGER,
              managerPermissions: {
                [ManagerPermissionKey.EDIT_PROFILE]: { enabled: true, requiresApproval: false },
              },
            }
          : { _id: 'customer-1', role: Role.CONSUMER, agency: 'agency-1' },
      ),
      update: jest.fn(async (id: string, patch: any) => ({ _id: id, ...patch })),
    };
    const s = new UsersService(usersRepo as any, {} as any, fakeAgencies() as any, {} as any, {} as any);
    // Has editProfile but not updateCustomerLocation — a location-only update should still be rejected.
    await expect(
      s.update('customer-1', 'agency-1', { location: { lat: 1, lng: 2 } }, asUser(Role.MANAGER, 'manager-1')),
    ).rejects.toThrow('You do not have permission to do this.');
  });

  it('allows an admin to edit anyone, restricted fields included', async () => {
    const usersRepo = {
      findById: jest.fn(async () => ({ _id: 'manager-2', role: Role.MANAGER, agency: 'agency-1' })),
      update: jest.fn(async (id: string, patch: any) => ({ _id: id, ...patch })),
    };
    const s = new UsersService(
      usersRepo as any,
      {} as any,
      fakeAgencies({ limits: { maxManagersPerWarehouse: 5 } }) as any,
      {} as any,
      {} as any,
    );
    await expect(
      s.update('manager-2', 'agency-1', { isActive: false }, asUser(Role.ADMIN, 'admin-1')),
    ).resolves.toMatchObject({ isActive: false });
  });
});

describe('UsersService.updateSelf — location lock', () => {
  it("rejects a location change when the customer's location is locked", async () => {
    const usersRepo = {
      findById: jest.fn(async () => ({ _id: 'customer-1', role: Role.CONSUMER, locationLocked: true })),
      update: jest.fn(),
    };
    const s = new UsersService(usersRepo as any, {} as any, {} as any, {} as any, {} as any);
    await expect(s.updateSelf('customer-1', { location: { lat: 1, lng: 2 } } as any)).rejects.toThrow(
      'Your delivery location is locked by your agency admin. Contact them to update it.',
    );
    expect(usersRepo.update).not.toHaveBeenCalled();
  });

  it('allows a location change when not locked', async () => {
    const usersRepo = {
      findById: jest.fn(async () => ({ _id: 'customer-1', role: Role.CONSUMER, locationLocked: false })),
      update: jest.fn(async (id: string, patch: any) => ({ _id: id, ...patch })),
    };
    const s = new UsersService(usersRepo as any, {} as any, {} as any, {} as any, {} as any);
    await expect(s.updateSelf('customer-1', { location: { lat: 1, lng: 2 } } as any)).resolves.toMatchObject({
      location: { lat: 1, lng: 2 },
    });
  });

  it('allows non-location fields to update even when locationLocked is true', async () => {
    const usersRepo = {
      findById: jest.fn(async () => ({ _id: 'customer-1', role: Role.CONSUMER, locationLocked: true })),
      update: jest.fn(async (id: string, patch: any) => ({ _id: id, ...patch })),
    };
    const s = new UsersService(usersRepo as any, {} as any, {} as any, {} as any, {} as any);
    await expect(s.updateSelf('customer-1', { name: 'New Name' } as any)).resolves.toMatchObject({
      name: 'New Name',
    });
  });
});

describe('UsersService — manager-per-warehouse limit', () => {
  it('rejects creating a second manager on a warehouse already at the default limit', async () => {
    const { service } = buildService({
      existingManagers: [{ _id: 'existing-manager', role: Role.MANAGER, warehouse: 'warehouse-1' }],
    });
    await expect(
      service.createTenantUser('agency-1', {
        name: 'New Manager',
        email: 'new-manager@example.com',
        password: 'password123',
        role: Role.MANAGER,
        warehouseId: 'warehouse-1',
      } as any),
    ).rejects.toThrow(/allows up to 1 manager/);
  });

  it('allows a second manager on a different warehouse', async () => {
    const { service } = buildService({
      existingManagers: [{ _id: 'existing-manager', role: Role.MANAGER, warehouse: 'warehouse-1' }],
    });
    await expect(
      service.createTenantUser('agency-1', {
        name: 'New Manager',
        email: 'new-manager@example.com',
        password: 'password123',
        role: Role.MANAGER,
        warehouseId: 'warehouse-2',
      } as any),
    ).resolves.toMatchObject({ _id: 'new-user' });
  });
});

describe('UsersService.createTenantUser — manager requires managingPro', () => {
  it('rejects creating a manager when the agency does not have Managing Pro', async () => {
    const { service } = buildService({ hasManagingPro: false });
    await expect(
      service.createTenantUser('agency-1', {
        name: 'New Manager',
        email: 'new-manager@example.com',
        password: 'password123',
        role: Role.MANAGER,
        warehouseId: 'warehouse-2',
      } as any),
    ).rejects.toThrow('Managing Pro is not enabled for your agency.');
  });

  it('does not gate delivery-agent/consumer creation behind managingPro', async () => {
    const { service } = buildService({ hasManagingPro: false });
    await expect(
      service.createTenantUser('agency-1', {
        name: 'New Agent',
        email: 'new-agent@example.com',
        password: 'password123',
        role: Role.DELIVERY_AGENT,
      } as any),
    ).resolves.toMatchObject({ _id: 'new-user' });
  });
});
