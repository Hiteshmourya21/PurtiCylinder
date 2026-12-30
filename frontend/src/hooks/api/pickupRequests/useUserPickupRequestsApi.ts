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

interface RespondPayload {
  requestId: string;
  approve: boolean;
  // Only meaningful with approve: true — how many of each type the
  // customer is confirming as actually picked up. Omitted, the backend
  // falls back to collecting their full current holding (unchanged
  // behavior from before this field existed).
  collectedQuantities?: Record<string, number>;
}

export function useRespondPickupRequestApi() {
  return useApiMutation<PickupRequest, RespondPayload>({
    method: "PATCH",
    url: (variables) => API_URLS.pickupRequests.respond(variables.requestId),
    body: ({ requestId: _requestId, ...rest }) => rest,
    invalidateKeys: [KEY, ["user", "me"], ["user", "notifications"]],
  });
}
