import { AgenciesService } from './agencies.service';

describe('AgenciesService yearly maintenance', () => {
  const due = new Date('2026-12-25T00:00:00.000Z');
  let agencies: Record<string, jest.Mock>;
  let plans: { findById: jest.Mock };
  let service: AgenciesService;

  beforeEach(() => {
    agencies = {
      findById: jest.fn().mockResolvedValue({ _id: 'ag1', maintenanceDueAt: null }),
      assignPlan: jest.fn().mockResolvedValue({ _id: 'ag1' }),
      moveMaintenanceDue: jest.fn().mockResolvedValue({ _id: 'ag1' }),
      listMaintenanceDue: jest.fn().mockResolvedValue([]),
    };
    plans = { findById: jest.fn().mockResolvedValue({ _id: 'p1', maintenancePrice: 3000 }) };
    service = new AgenciesService(agencies as never, plans as never, {} as never);
  });

  it('starts one year after joining a plan with maintenance', async () => {
    await service.assignPlan('ag1', 'p1');
    const dueAt: Date = agencies.assignPlan.mock.calls[0][2];
    expect(dueAt.getFullYear()).toBe(new Date().getFullYear() + 1);
  });

  it('keeps a running date when a plan is assigned again', async () => {
    agencies.findById.mockResolvedValue({ _id: 'ag1', maintenanceDueAt: due });
    await service.assignPlan('ag1', 'p1');
    expect(agencies.assignPlan).toHaveBeenCalledWith('ag1', 'p1', due);
  });

  it('has no date on a plan without maintenance', async () => {
    plans.findById.mockResolvedValue({ _id: 'p1' });
    agencies.findById.mockResolvedValue({ _id: 'ag1', maintenanceDueAt: due });
    await service.assignPlan('ag1', 'p1');
    expect(agencies.assignPlan).toHaveBeenCalledWith('ag1', 'p1', null);
  });

  it('moves one year on from the date that was due', async () => {
    await service.markMaintenancePaid('ag1', due);
    const [, expected, next] = agencies.moveMaintenanceDue.mock.calls[0];
    expect(expected).toEqual(due);
    expect(next.toISOString()).toBe('2027-12-25T00:00:00.000Z');
    expect(due.toISOString()).toBe('2026-12-25T00:00:00.000Z');
  });

  it('refuses a second payment for the same date', async () => {
    agencies.moveMaintenanceDue.mockResolvedValue(null);
    await expect(service.markMaintenancePaid('ag1', due)).rejects.toMatchObject({
      response: { code: 'MAINTENANCE_DATE_CHANGED' },
    });
  });

  it('lists what is due with the amount from the plan', async () => {
    agencies.listMaintenanceDue.mockResolvedValue([
      { _id: 'ag1', name: 'Sharma', maintenanceDueAt: due, plan: { maintenancePrice: 3000 } },
    ]);
    await expect(service.listMaintenanceDue()).resolves.toEqual([
      { id: 'ag1', name: 'Sharma', dueAt: due, amount: 3000 },
    ]);
  });
});
