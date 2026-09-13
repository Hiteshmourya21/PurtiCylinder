import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { PaginatedResult, PickupRequest } from "@/types";

const KEY = ["user", "pickup-requests"];

export function useUserPickupRequestsListApi(filters: { status?: string; limit?: number } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<PickupRequest>>(
    [...KEY, "list", JSON.stringify(filters)],
    `${API_URLS.pickupRequests.list()}${query}`,
  );
}

export function useRespondPickupRequestApi() {
  return useApiMutation<PickupRequest, { requestId: string; approve: boolean }>({
    method: "PATCH",
    url: (variables) => API_URLS.pickupRequests.respond(variables.requestId),
    body: ({ requestId: _requestId, ...rest }) => rest,
    invalidateKeys: [KEY, ["user", "me"]],
  });
}
