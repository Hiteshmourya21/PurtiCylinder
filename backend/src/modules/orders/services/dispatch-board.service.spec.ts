import { Role } from '../../../common/enums/role.enum';
import { DispatchBoardService } from './dispatch-board.service';

const user = { userId: 'admin-1', role: Role.ADMIN } as any;

function build({ deliveryPro = true, managingPro = false } = {}) {
  const orders = {
    list: jest.fn(async () => ({
      data: [{ _id: 'o1', deliveryOtp: '1234', quantity: { '19': 2 } }],
      total: 1,
    })),
    listActiveForAgents: jest.fn(async () => [
      { _id: 'o2', deliveryAgent: 'a1', deliveryOtp: '9', quantity: { '19': 2, '5': 0 } },
      { _id: 'o3', deliveryAgent: 'a1', quantity: { '19': 3 } },
      { _id: 'o4', deliveryAgent: 'a1', quantity: { '19': 7 }, restNotNeeded: true },
    ]),
  };
  const users = {
    assertManagerAllowed: jest.fn(async () => undefined),
    listByAgency: jest.fn(async () => [
      { _id: 'a1', name: 'Ravi', isActive: true, filledInventory: { '19': 4 } },
      { _id: 'a2', name: 'Left', isActive: false },
    ]),
  };
  const agencies = {
    hasFeature: jest.fn(async (_id: string, key: string) =>
      key === 'deliveryPro' ? deliveryPro : managingPro,
    ),
  };
  const attendance = { getStatus: jest.fn(async () => ({ clockedIn: false })) };
  return new DispatchBoardService(orders as any, users as any, agencies as any, attendance as any);
}

describe('DispatchBoardService', () => {
  it('needs Delivery Pro', async () => {
    await expect(build({ deliveryPro: false }).getBoard('ag', user)).rejects.toMatchObject({
      response: { code: 'DELIVERY_PRO_NOT_ON_PLAN' },
    });
  });

  it('adds up what each truck still needs and never sends an OTP', async () => {
    const board = await build().getBoard('ag', user);
    expect(board.lanes).toHaveLength(1);
    expect(board.lanes[0]).toMatchObject({
      needed: { '19': 5 },
      filledInventory: { '19': 4 },
      clockedIn: null,
    });
    expect(JSON.stringify(board)).not.toContain('deliveryOtp');
  });

  it('reports attendance only when it is tracked', async () => {
    const board = await build({ managingPro: true }).getBoard('ag', user);
    expect(board.lanes[0].clockedIn).toBe(false);
  });
});
