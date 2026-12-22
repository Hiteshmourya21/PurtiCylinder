import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { Plan, PlanBillingPeriod } from "@/types";

const KEY = ["platform", "plans"];

export function usePlansListApi(includeInactive = false) {
  const query = buildQuery({ includeInactive: includeInactive || undefined });
  return useApiQuery<Plan[]>([...KEY, "list", includeInactive], `${API_URLS.plans.list()}${query}`);
}

export function usePlanDetailApi(id: string | undefined) {
  return useApiQuery<Plan>([...KEY, "detail", id], API_URLS.plans.detail(id ?? ""), { enabled: !!id });
}

export interface PlanFieldsPayload {
  name: string;
  slug: string;
  limits: Record<string, number>;
  features: Record<string, boolean>;
  billingPeriod: PlanBillingPeriod;
  price: number;
  maintenancePrice?: number;
  isDefault?: boolean;
  isActive?: boolean;
  isPublic?: boolean;
}

export function useCreatePlanApi() {
  return useApiMutation<Plan, PlanFieldsPayload>({
    method: "POST",
    url: API_URLS.plans.create(),
    invalidateKeys: [KEY],
  });
}

export function useUpdatePlanApi() {
  return useApiMutation<Plan, { id: string } & Partial<PlanFieldsPayload>>({
    method: "PATCH",
    url: (variables) => API_URLS.plans.detail(variables.id),
    body: ({ id: _id, ...rest }) => rest,
    invalidateKeys: [KEY, ["platform", "agencies"]],
  });
}

export function useDeletePlanApi() {
  return useApiMutation<Plan, { id: string }>({
    method: "DELETE",
    url: (variables) => API_URLS.plans.delete(variables.id),
    invalidateKeys: [KEY],
  });
}
