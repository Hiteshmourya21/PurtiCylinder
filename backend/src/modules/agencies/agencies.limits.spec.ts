import { AgenciesService } from './agencies.service';

describe('AgenciesService.assertWithinLimit', () => {
  const check = async (limits: Record<string, number>, used: number) => {
    const service = Object.create(AgenciesService.prototype) as AgenciesService;
    jest.spyOn(service, 'getResolvedConfiguration').mockResolvedValue({ limits, features: {} } as never);
    const countUsed = jest.fn().mockResolvedValue(used);
    const result = service.assertWithinLimit('ag1', 'maxConsumers', countUsed, {
      code: 'CUSTOMER_LIMIT_REACHED',
      message: (limit) => `up to ${limit}`,
    });
    return { result, countUsed };
  };

  it('allows the last one and refuses the next', async () => {
    await expect((await check({ maxConsumers: 10 }, 9)).result).resolves.toBeUndefined();
    await expect((await check({ maxConsumers: 10 }, 10)).result).rejects.toMatchObject({
      response: { code: 'CUSTOMER_LIMIT_REACHED', message: 'up to 10' },
    });
  });

  it('treats 0 as none allowed', async () => {
    await expect((await check({ maxConsumers: 0 }, 0)).result).rejects.toMatchObject({
      response: { code: 'CUSTOMER_LIMIT_REACHED' },
    });
  });

  it.each([{ maxConsumers: -1 }, {}])('never counts for an unlimited plan (%j)', async (limits) => {
    const { result, countUsed } = await check(limits as Record<string, number>, 9999);
    await expect(result).resolves.toBeUndefined();
    expect(countUsed).not.toHaveBeenCalled();
  });
});

describe('AgenciesService.assertUdharAllowed', () => {
  const check = (features: Record<string, boolean>) => {
    const service = Object.create(AgenciesService.prototype) as AgenciesService;
    jest.spyOn(service, 'getResolvedConfiguration').mockResolvedValue({ limits: {}, features } as never);
    return service.assertUdharAllowed('ag1');
  };

  it('refuses only when the plan switches udhar off', async () => {
    await expect(check({ udharManagement: false })).rejects.toMatchObject({
      response: { code: 'UDHAR_NOT_ON_PLAN' },
    });
    await expect(check({ udharManagement: true })).resolves.toBeUndefined();
    await expect(check({})).resolves.toBeUndefined();
  });
});
