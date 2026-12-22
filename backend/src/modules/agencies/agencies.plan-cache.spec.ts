import { AgenciesService } from './agencies.service';
import { PlansService } from '../plans/plans.service';
import { AddOnsService } from '../add-ons/add-ons.service';

describe('AgenciesService plan cache', () => {
  let features: Record<string, boolean>;
  let find: jest.Mock;
  let plans: PlansService;
  let addOns: AddOnsService;
  let service: AgenciesService;

  beforeEach(() => {
    jest.useFakeTimers();
    features = { deliveryPro: false };
    find = jest.fn(async (id: string) => ({
      _id: id,
      plan: { features: { ...features }, limits: {} },
      activeAddOns: [],
    }));
    const saved = async () => ({ _id: 'x', activeAddOns: [] });
    plans = new PlansService({ findById: saved, update: saved, setActive: saved } as never);
    addOns = new AddOnsService({ findById: saved, update: saved, setActive: saved } as never);
    const agencies = {
      findByIdWithPlanAndAddOns: find,
      findById: saved,
      assignPlan: saved,
      addActiveAddOn: saved,
      removeActiveAddOn: saved,
    };
    service = new AgenciesService(agencies as never, plans, addOns);
  });
  afterEach(() => jest.useRealTimers());

  const ask = () => service.hasFeature('ag1', 'deliveryPro');

  it('reads once for many questions, separately for each agency', async () => {
    await Promise.all([ask(), ask(), service.isSwitchedOff('ag1', 'udharManagement')]);
    await ask();
    expect(find).toHaveBeenCalledTimes(1);
    await service.hasFeature('ag2', 'deliveryPro');
    expect(find).toHaveBeenCalledTimes(2);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['a new plan', () => service.assignPlan('ag1', 'p')],
    ['an add-on given', () => service.assignAddOn('ag1', 'a')],
    ['an add-on taken away', () => service.removeAddOn('ag1', 'a')],
    ['the plan edited', () => plans.update('p', {})],
    ['the plan turned off', () => plans.deactivate('p')],
    ['the add-on edited', () => addOns.update('a', {})],
    ['the add-on turned off', () => addOns.deactivate('a')],
    ['a minute later', async () => jest.advanceTimersByTime(60_001)],
  ])('notices %s', async (_name, change) => {
    expect(await ask()).toBe(false);
    features.deliveryPro = true;
    await change();
    expect(await ask()).toBe(true);
  });

  it('does not keep a failure', async () => {
    find.mockRejectedValueOnce(new Error('Atlas is away'));
    await expect(ask()).rejects.toThrow('Atlas is away');
    expect(await ask()).toBe(false);
  });
});
