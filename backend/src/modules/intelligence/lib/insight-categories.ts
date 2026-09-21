import { InsightCategory } from '../schemas/insight-action.schema';

// Derives an Action Center category from an insight's `type` prefix —
// `type` stays a free string (see insight-action.schema.ts's own note on
// why), this just buckets the ones that exist today for grouping/filtering.
// A new prefix nobody's added here yet safely falls through to 'other'
// rather than throwing.
const PREFIX_CATEGORY: [prefix: string, category: InsightCategory][] = [
  ['business_low_stock', 'inventory'],
  ['business_inactive_customers', 'customer'],
  ['business_delivery', 'delivery'],
  ['business_reassignment', 'delivery'],
  ['business_', 'sales'],
  ['customer_', 'customer'],
  ['agent_attendance', 'attendance'],
  ['agent_anomaly', 'agent'],
  ['agent_', 'agent'],
  ['delivery_', 'delivery'],
  ['inventory_', 'inventory'],
  ['stock_out', 'inventory'],
];

export function categorizeInsightType(type: string): InsightCategory {
  for (const [prefix, category] of PREFIX_CATEGORY) {
    if (type.startsWith(prefix)) return category;
  }
  return 'other';
}
