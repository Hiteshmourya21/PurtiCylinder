import { categorizeInsightType } from './insight-categories';

describe('categorizeInsightType', () => {
  it('buckets sales insights', () => {
    expect(categorizeInsightType('business_orders')).toBe('sales');
    expect(categorizeInsightType('business_revenue')).toBe('sales');
  });

  it('buckets delivery insights, including the business_-prefixed ones', () => {
    expect(categorizeInsightType('business_delivery_delays')).toBe('delivery');
    expect(categorizeInsightType('business_reassignment_rate')).toBe('delivery');
    expect(categorizeInsightType('agent_anomaly_delay')).toBe('agent');
  });

  it('buckets inventory insights, including stock-out and low-stock', () => {
    expect(categorizeInsightType('business_low_stock')).toBe('inventory');
    expect(categorizeInsightType('stock_out_risk')).toBe('inventory');
    expect(categorizeInsightType('inventory_frequent_adjustment')).toBe('inventory');
  });

  it('buckets customer insights, including the business_-prefixed one', () => {
    expect(categorizeInsightType('customer_inactive')).toBe('customer');
    expect(categorizeInsightType('business_inactive_customers')).toBe('customer');
  });

  it('buckets attendance insights before falling through to agent', () => {
    expect(categorizeInsightType('agent_attendance_rate')).toBe('attendance');
    expect(categorizeInsightType('agent_target_below_expectation')).toBe('agent');
  });

  it('falls through to other for an unrecognized prefix', () => {
    expect(categorizeInsightType('something_new')).toBe('other');
  });
});
