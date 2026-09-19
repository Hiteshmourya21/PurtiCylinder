import { IntelligenceActionsService } from './intelligence-actions.service';

function buildService() {
  const insightActions = {
    upsert: jest.fn(async (data: any) => ({ _id: 'ia-1', ...data })),
    findById: jest.fn(),
    listForAgency: jest.fn(async () => ({ data: [], total: 0 })),
    updateStatus: jest.fn(),
  };
  const agencies = { hasFeature: jest.fn(async () => true) };
  const service = new IntelligenceActionsService(insightActions as any, agencies as any);
  return { service, insightActions };
}

describe('IntelligenceActionsService.persist', () => {
  it('builds a dedupe key from agencyId:type:entityId, with no period component', async () => {
    const { service, insightActions } = buildService();

    await service.persist('agency-1', [
      {
        type: 'customer_inactive',
        severity: 'warning',
        message: 'x',
        relatedEntityType: 'customer',
        relatedEntityId: 'cust-1',
      },
    ]);

    expect(insightActions.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ dedupeKey: 'agency-1:customer_inactive:cust-1' }),
    );
  });

  it('falls back to the agency-wide dedupe key when there is no related entity', async () => {
    const { service, insightActions } = buildService();

    await service.persist('agency-1', [{ type: 'business_low_stock', severity: 'critical', message: 'x' }]);

    expect(insightActions.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ dedupeKey: 'agency-1:business_low_stock:agency' }),
    );
  });

  it('produces distinct dedupe keys for two agencies with the same agency-wide insight type', async () => {
    const { service, insightActions } = buildService();

    await service.persist('agency-1', [{ type: 'business_low_stock', severity: 'critical', message: 'x' }]);
    await service.persist('agency-2', [{ type: 'business_low_stock', severity: 'critical', message: 'x' }]);

    const keys = insightActions.upsert.mock.calls.map((call: any[]) => call[0].dedupeKey);
    expect(new Set(keys).size).toBe(2);
  });

  it('computes and attaches a category derived from the insight type', async () => {
    const { service, insightActions } = buildService();

    await service.persist('agency-1', [{ type: 'business_low_stock', severity: 'critical', message: 'x' }]);

    expect(insightActions.upsert).toHaveBeenCalledWith(expect.objectContaining({ category: 'inventory' }));
  });

  it('only persists warning/critical insights, never info', async () => {
    const { service, insightActions } = buildService();

    await service.persist('agency-1', [
      { type: 'business_orders', severity: 'info', message: 'up 20%' },
      { type: 'business_low_stock', severity: 'critical', message: 'low' },
    ]);

    expect(insightActions.upsert).toHaveBeenCalledTimes(1);
    expect(insightActions.upsert).toHaveBeenCalledWith(expect.objectContaining({ type: 'business_low_stock' }));
  });
});
