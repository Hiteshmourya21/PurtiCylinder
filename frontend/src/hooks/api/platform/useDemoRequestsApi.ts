import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { DemoRequest, DemoRequestStatus, PaginatedResult } from "@/types";

const KEY = ["platform", "demo-requests"];

export interface DemoRequestFilters {
  // "open" covers every status that still needs work.
  status?: "open" | DemoRequestStatus;
  page?: number;
  limit?: number;
}

export function useDemoRequestsApi(filters: DemoRequestFilters = {}) {
  return useApiQuery<PaginatedResult<DemoRequest>>(
    [...KEY, JSON.stringify(filters)],
    `${API_URLS.demoRequests.list()}${buildQuery({ ...filters })}`,
  );
}

export function useUpdateDemoRequestApi() {
  return useApiMutation<DemoRequest, { id: string; status: DemoRequestStatus; note: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.demoRequests.update(variables.id),
    body: ({ id: _id, ...rest }) => rest,
    invalidateKeys: [KEY],
  });
}
