import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Role } from '../../../common/enums/role.enum';
import { OrdersService } from '../../orders/orders.service';
import { UpdatePermissionsDto } from '../dto/update-permissions.dto';
import { MyConfigurationController } from '../my-configuration.controller';
import { UsersService } from '../users.service';
import { resolvePermissions } from './personal-permissions';

const refused = (code: string) => ({ response: { code } });

describe('resolvePermissions', () => {
  it.each([
    [false, undefined, false],
    [true, undefined, true],
    [true, null, true],
    [true, false, false],
    [false, true, true],
  ])('Settings %s, own rule %s: %s', (setting, own, expected) => {
    const person = { permissionOverrides: own === undefined ? {} : { agentsCanTakeOrders: own } };
    expect(resolvePermissions({ agentsCanTakeOrders: setting }, person).agentsCanTakeOrders).toBe(expected);
  });

  it('keeps "with approval", for everyone and for one person', () => {
    expect(resolvePermissions({ extraLoadMode: 'approval' }, {}).extraLoadMode).toBe('approval');
    const own = { permissionOverrides: { extraLoadMode: 'approval' as const } };
    expect(resolvePermissions({ extraLoadMode: 'allowed' }, own).extraLoadMode).toBe('approval');
  });

  it('works for people and agencies saved before this existed', () => {
    for (const person of [undefined, null, {}, { permissionOverrides: null }]) {
      expect(resolvePermissions(undefined, person)).toEqual({
        agentsCanTakeOrders: false,
        agentCompleteMode: 'off',
        pickupWithoutPhoneMode: 'approval',
        extraLoadMode: 'off',
        agentsCanSellExtra: false,
        agentsCanLoadSpare: false,
        agentsCanCollectUdhar: true,
        customersCanCancel: true,
      });
    }
  });
});

describe('the orders API obeys one person’s own rule', () => {
  // Two people under the same settings; only the second one has own rules.
  function build(config: any, permissionOverrides: any) {
    const order = {
      _id: 'o1',
      agency: 'ag1',
      consumer: 'own',
      deliveryAgent: 'own',
      status: 'assigned',
      originQuantity: { '19': 1 },
      quantity: { '19': 1 },
    };
    const repo = {
      findById: jest.fn(async () => order),
      assignIfPending: jest.fn(async () => null),
      cancelIfNotLoaded: jest.fn(async () => null),
    };
    const agencies = { findByIdOrThrow: jest.fn(async () => ({ config })) };
    const users = {
      findByIdOrThrow: jest.fn(async (id: string) =>
        id === 'own' ? { _id: id, permissionOverrides } : { _id: id },
      ),
    };
    const none: any = {};
    return new OrdersService(
      repo as any,
      none,
      none,
      agencies as any,
      users as any,
      none,
      none,
      none,
      none,
      none,
      none,
      none,
    );
  }

  it('taking an order: denied to one agent, open to the others, and the other way round', async () => {
    // ORDER_ALREADY_TAKEN comes after the permission check, so it means "allowed".
    const denied = build({ agentsCanTakeOrders: true }, { agentsCanTakeOrders: false });
    await expect(denied.takeOrder('ag1', 'o1', 'own')).rejects.toMatchObject(refused('TAKING_ORDERS_OFF'));
    await expect(denied.takeOrder('ag1', 'o1', 'other')).rejects.not.toMatchObject(
      refused('TAKING_ORDERS_OFF'),
    );
    const granted = build({ agentsCanTakeOrders: false }, { agentsCanTakeOrders: true });
    await expect(granted.takeOrder('ag1', 'o1', 'other')).rejects.toMatchObject(refused('TAKING_ORDERS_OFF'));
    await expect(granted.takeOrder('ag1', 'o1', 'own')).resolves.toMatchObject({ _id: 'o1' });
  });

  it('completing an order', async () => {
    const denied = build({ agentCompleteMode: 'allowed' }, { agentCompleteMode: 'off' });
    await expect(denied.completeByAgent('ag1', 'o1', 'own', {})).rejects.toMatchObject(
      refused('AGENT_COMPLETE_NOT_ALLOWED'),
    );
    const granted = build({ agentCompleteMode: 'off' }, { agentCompleteMode: 'allowed' });
    await expect(granted.completeByAgent('ag1', 'o1', 'own', {})).rejects.toMatchObject(
      refused('ORDER_NOT_YET_DELIVERED'),
    );
  });

  it('asking for extra cylinders', async () => {
    const denied = build({ extraLoadMode: 'approval', cylinderTypes: ['19'] }, { extraLoadMode: 'off' });
    await expect(denied.requestExtraLoad('ag1', 'o1', 'own', { '19': 1 })).rejects.toMatchObject(
      refused('EXTRA_LOAD_NOT_ALLOWED'),
    );
  });

  it('cancelling as a customer', async () => {
    const dto: any = { reason: 'mistake' };
    const denied = build({ customersCanCancel: true }, { customersCanCancel: false });
    await expect(denied.cancelByCustomer('ag1', 'o1', 'own', dto)).rejects.toMatchObject(
      refused('CUSTOMER_CANCEL_OFF'),
    );
    const granted = build({ customersCanCancel: false }, { customersCanCancel: true });
    await expect(granted.cancelByCustomer('ag1', 'o1', 'own', dto)).rejects.toMatchObject(
      refused('TOO_LATE_TO_CANCEL'),
    );
    // Back to "same as Settings".
    const reset = build({ customersCanCancel: false }, {});
    await expect(reset.cancelByCustomer('ag1', 'o1', 'own', dto)).rejects.toMatchObject(
      refused('CUSTOMER_CANCEL_OFF'),
    );
  });
});

describe('UsersService.setPermissions', () => {
  function build(person: any) {
    const service: UsersService = Object.create(UsersService.prototype);
    const users = {
      findById: jest.fn(async () => person),
      setPermissionOverrides: jest.fn(async () => person),
    };
    Object.assign(service, { users });
    return { service, users };
  }

  it('saves only what fits the person, and null to follow Settings again', async () => {
    const { service, users } = build({ _id: 'a1', agency: 'ag1', role: Role.DELIVERY_AGENT });
    await service.setPermissions('ag1', 'a1', { extraLoadMode: null });
    expect(users.setPermissionOverrides).toHaveBeenCalledWith('a1', { extraLoadMode: null });
    await expect(service.setPermissions('ag1', 'a1', { customersCanCancel: true })).rejects.toMatchObject(
      refused('PERMISSION_NOT_FOR_ROLE'),
    );
  });

  it('never touches a person of another agency, or an admin', async () => {
    const other = build({ _id: 'a1', agency: 'ag2', role: Role.DELIVERY_AGENT });
    await expect(other.service.setPermissions('ag1', 'a1', { extraLoadMode: 'off' })).rejects.toBeDefined();
    expect(other.users.setPermissionOverrides).not.toHaveBeenCalled();
    const owner = build({ _id: 'o1', agency: 'ag1', role: Role.ADMIN });
    await expect(owner.service.setPermissions('ag1', 'o1', { extraLoadMode: 'off' })).rejects.toMatchObject(
      refused('PERMISSION_NOT_FOR_ROLE'),
    );
  });
});

describe('what the API accepts and tells', () => {
  const errors = (body: object) => validateSync(plainToInstance(UpdatePermissionsDto, body)).length;

  it('accepts null and refuses unknown values', () => {
    expect(errors({ extraLoadMode: null, agentsCanSellExtra: null })).toBe(0);
    expect(errors({ extraLoadMode: 'sometimes' })).toBe(1);
    expect(errors({ agentsCanSellExtra: 'yes' })).toBe(1);
  });

  it('gives an agent the settings that apply to them, and the owner the agency’s', async () => {
    const agencies = {
      getResolvedConfiguration: jest.fn(async () => ({
        businessConfig: { extraLoadMode: 'off', upiId: 'x@y' },
      })),
    };
    const users = {
      findByIdOrThrow: jest.fn(async () => ({ permissionOverrides: { extraLoadMode: 'allowed' } })),
    };
    const controller = new MyConfigurationController(agencies as any, users as any);
    const read = async (role: Role) =>
      (await controller.getMyConfiguration({ role, agencyId: 'ag1', userId: 'u1' } as any)).businessConfig;
    expect(await read(Role.DELIVERY_AGENT)).toMatchObject({ extraLoadMode: 'allowed', upiId: 'x@y' });
    expect(await read(Role.ADMIN)).toEqual({ extraLoadMode: 'off', upiId: 'x@y' });
  });
});
