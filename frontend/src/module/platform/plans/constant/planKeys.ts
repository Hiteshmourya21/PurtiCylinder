// A curated, fixed set of keys rather than an arbitrary JSON editor — a new
// enforceable limit/feature is a one-line addition here, not a UI that lets
// an operator type any key and silently do nothing. Matches DEFAULT_PLAN_SEED
// in backend/src/modules/plans/plans.service.ts exactly.
export const KNOWN_LIMIT_KEYS = [
  "maxWarehouses",
  "maxDeliveryAgents",
  "maxConsumers",
  "maxOrdersPerMonth",
  "maxManagersPerWarehouse",
] as const;
export type LimitKey = (typeof KNOWN_LIMIT_KEYS)[number];

export const LIMIT_KEY_LABELS: Record<LimitKey, string> = {
  maxWarehouses: "Max Warehouses",
  maxDeliveryAgents: "Max Delivery Agents",
  maxConsumers: "Max Consumers",
  maxOrdersPerMonth: "Max Orders / Month",
  maxManagersPerWarehouse: "Max Managers per Warehouse",
};

// liveTracking is deliberately excluded — it lives only on the Add-on side
// (see module/platform/add-ons/constant/addOnFeatureKeys.ts).
//
// pushNotifications: renamed from the original "smsNotifications" — actual
// enforcement is deferred until the mobile app exists to receive push
// tokens. Onboarding email will use Brevo later (no feature flag needed for
// that). WhatsApp transactional messaging is planned as a future paid
// add-on, not a plan feature — see featureGating.md.
export const KNOWN_FEATURE_KEYS = [
  "multiWarehouse",
  "analyticsExport",
  "whiteLabel",
  "pushNotifications",
  "udharManagement",
] as const;
export type FeatureKey = (typeof KNOWN_FEATURE_KEYS)[number];

export const FEATURE_KEY_LABELS: Record<FeatureKey, string> = {
  multiWarehouse: "Multi-Warehouse",
  analyticsExport: "Analytics Export",
  whiteLabel: "White-Label Branding",
  pushNotifications: "Push Notifications",
  udharManagement: "Udhar Management",
};
