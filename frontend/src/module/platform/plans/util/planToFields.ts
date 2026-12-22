import type { PlanFieldsPayload } from "@/hooks/api/platform/usePlansApi";
import type { Plan } from "@/types";

// The editable fields of a saved plan, for both places that edit one.
export function planToFields(plan: Plan): PlanFieldsPayload {
  return {
    name: plan.name,
    slug: plan.slug,
    limits: plan.limits,
    features: plan.features,
    billingPeriod: plan.billingPeriod,
    price: plan.price,
    maintenancePrice: plan.maintenancePrice ?? 0,
    isDefault: plan.isDefault,
    isActive: plan.isActive,
    isPublic: plan.isPublic ?? false,
  };
}
