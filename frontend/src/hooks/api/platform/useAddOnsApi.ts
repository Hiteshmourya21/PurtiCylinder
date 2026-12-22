import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AddOn, BillingPeriod } from "@/types";

const KEY = ["platform", "add-ons"];

export function useAddOnsListApi(includeInactive = false) {
  const query = buildQuery({ includeInactive: includeInactive || undefined });
  return useApiQuery<AddOn[]>([...KEY, "list", includeInactive], `${API_URLS.addOns.list()}${query}`);
}

export function useAddOnDetailApi(id: string | undefined) {
  return useApiQuery<AddOn>([...KEY, "detail", id], API_URLS.addOns.detail(id ?? ""), { enabled: !!id });
}

export interface AddOnFieldsPayload {
  name: string;
  slug: string;
  description?: string;
  // Bundle — every feature key this add-on unlocks together (e.g. Delivery
  // Pro + Live Tracking as one purchase).
  features: string[];
  price: number;
  billingPeriod: BillingPeriod;
  isActive?: boolean;
  isPublic?: boolean;
}

export function useCreateAddOnApi() {
  return useApiMutation<AddOn, AddOnFieldsPayload>({
    method: "POST",
    url: API_URLS.addOns.create(),
    invalidateKeys: [KEY],
  });
}

export function useUpdateAddOnApi() {
  return useApiMutation<AddOn, { id: string } & Partial<AddOnFieldsPayload>>({
    method: "PATCH",
    url: (variables) => API_URLS.addOns.detail(variables.id),
    body: ({ id: _id, ...rest }) => rest,
    invalidateKeys: [KEY, ["platform", "agencies"]],
  });
}

export function useDeleteAddOnApi() {
  return useApiMutation<AddOn, { id: string }>({
    method: "DELETE",
    url: (variables) => API_URLS.addOns.delete(variables.id),
    invalidateKeys: [KEY],
  });
}
