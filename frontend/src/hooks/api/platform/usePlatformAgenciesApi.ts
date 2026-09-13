import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AgencyListItem, AgencyPlatformDetail, PaginatedResult, User } from "@/types";

const KEY = ["platform", "agencies"];

export interface AgencyFilters {
  search?: string;
  status?: "active" | "suspended";
  page?: number;
  limit?: number;
  includeArchived?: boolean;
}

export function usePlatformAgenciesListApi(filters: AgencyFilters = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<AgencyListItem>>(
    [...KEY, "list", JSON.stringify(filters)],
    `${API_URLS.platformAgencies.list()}${query}`,
  );
}

export function usePlatformAgencyDetailApi(id: string | undefined) {
  return useApiQuery<AgencyPlatformDetail>([...KEY, "detail", id], API_URLS.platformAgencies.detail(id ?? ""), {
    enabled: !!id,
  });
}

interface CreateAgencyPayload {
  agencyName: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export function useCreatePlatformAgencyApi() {
  return useApiMutation<{ agency: AgencyListItem; admin: User }, CreateAgencyPayload>({
    method: "POST",
    url: API_URLS.platformAgencies.create(),
    invalidateKeys: [KEY],
  });
}

export function useAssignPlanApi() {
  return useApiMutation<AgencyListItem, { agencyId: string; planId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.platformAgencies.assignPlan(variables.agencyId),
    body: ({ agencyId: _agencyId, ...rest }) => rest,
    invalidateKeys: [KEY],
  });
}

export function useSuspendAgencyApi() {
  return useApiMutation<AgencyListItem, { agencyId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.platformAgencies.suspend(variables.agencyId),
    invalidateKeys: [KEY],
  });
}

export function useReactivateAgencyApi() {
  return useApiMutation<AgencyListItem, { agencyId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.platformAgencies.reactivate(variables.agencyId),
    invalidateKeys: [KEY],
  });
}

export function useDeleteAgencyApi() {
  return useApiMutation<AgencyListItem, { agencyId: string }>({
    method: "DELETE",
    url: (variables) => API_URLS.platformAgencies.delete(variables.agencyId),
    invalidateKeys: [KEY],
  });
}

export function useAssignAddOnApi() {
  return useApiMutation<AgencyListItem, { agencyId: string; addOnId: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.platformAgencies.assignAddOn(variables.agencyId),
    body: ({ agencyId: _agencyId, ...rest }) => rest,
    invalidateKeys: [KEY],
  });
}

export function useRemoveAddOnApi() {
  return useApiMutation<AgencyListItem, { agencyId: string; addOnId: string }>({
    method: "DELETE",
    url: (variables) => API_URLS.platformAgencies.removeAddOn(variables.agencyId, variables.addOnId),
    invalidateKeys: [KEY],
  });
}
