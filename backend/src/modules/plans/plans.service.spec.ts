import { PlansService } from './plans.service';

describe('PlansService.resolveEffectiveConfig', () => {
  const service = Object.create(PlansService.prototype) as PlansService;

  it('merges plan limits/features with agency overrides, overrides winning', () => {
    const plan = {
      limits: { maxWarehouses: 1, maxDeliveryAgents: 3 },
      features: { multiWarehouse: false, udharManagement: true },
    };
    const overrides = { limits: { maxWarehouses: 5 }, features: { multiWarehouse: true } };

    const result = service.resolveEffectiveConfig(plan as never, overrides);

    expect(result.limits).toEqual({ maxWarehouses: 5, maxDeliveryAgents: 3 });
    expect(result.features).toEqual({ multiWarehouse: true, udharManagement: true });
  });

  it('handles a null plan and no overrides gracefully', () => {
    const result = service.resolveEffectiveConfig(null, undefined);
    expect(result).toEqual({ limits: {}, features: {} });
  });
});
