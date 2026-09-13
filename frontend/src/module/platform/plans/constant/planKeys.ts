// A curated, fixed set of keys rather than an arbitrary JSON editor — a new
// enforceable limit/feature is a one-line addition here, not a UI that lets
// an operator type any key and silently do nothing. Matches DEFAULT_PLAN_SEED
// in backend/src/modules/plans/plans.service.ts exactly.
export const KNOWN_LIMIT_KEYS = [
  "maxWarehouses",
  "maxDeliveryAgents",
  "maxConsumers",
  "maxOrdersPerMonth",
] as const;
export type LimitKey = (typeof KNOWN_LIMIT_KEYS)[number];

export const LIMIT_KEY_LABELS: Record<LimitKey, string> = {
  maxWarehouses: "Max Warehouses",
  maxDeliveryAgents: "Max Delivery Agents",
  maxConsumers: "Max Consumers",
  maxOrdersPerMonth: "Max Orders / Month",
};

// liveTracking is deliberately excluded — it lives only on the Add-on side
// (see module/platform/add-ons/constant/addOnFeatureKeys.ts).
export const KNOWN_FEATURE_KEYS = [
  "multiWarehouse",
  "analyticsExport",
  "whiteLabel",
  "smsNotifications",
  "udharManagement",
] as const;
export type FeatureKey = (typeof KNOWN_FEATURE_KEYS)[number];

export const FEATURE_KEY_LABELS: Record<FeatureKey, string> = {
  multiWarehouse: "Multi-Warehouse",
  analyticsExport: "Analytics Export",
  whiteLabel: "White-Label Branding",
  smsNotifications: "SMS Notifications",
  udharManagement: "Udhar Management",
};
