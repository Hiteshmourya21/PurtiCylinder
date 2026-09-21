// Starter list of feature keys an add-on can unlock — curated, not
// arbitrary, same reasoning as plans/constant/planKeys.ts. Extending this is
// a one-line frontend change; the backend's AddOn.features is a plain
// string array, so an add-on can bundle several of these keys at once.
export const KNOWN_ADDON_FEATURE_KEYS = ["liveTracking", "deliveryPro", "managingPro", "intelligencePro"] as const;
export type AddOnFeatureKey = (typeof KNOWN_ADDON_FEATURE_KEYS)[number];

export const ADDON_FEATURE_KEY_LABELS: Record<AddOnFeatureKey, string> = {
  liveTracking: "Live Tracking",
  deliveryPro: "Delivery Pro",
  managingPro: "Managing Pro",
  intelligencePro: "Intelligence Pro",
};
