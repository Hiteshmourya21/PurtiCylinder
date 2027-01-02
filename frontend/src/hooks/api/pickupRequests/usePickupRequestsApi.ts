import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { PaginatedResult, PickupRequest } from "@/types";

// Under "notifications", so that a new request shows at once.
const KEY = ["notifications", "pickup-requests"];

/** Waiting for the office: agents who want empties from customers without a phone. */
export function useOfficePickupRequestsApi() {
  return useApiQuery<PaginatedResult<PickupRequest>>(KEY, API_URLS.pickupRequests.list(), { refetchInterval: 60_000 });
}

export function useAnswerPickupRequestApi() {
  return useApiMutation<
    PickupRequest,
    { requestId: string; approve: boolean; collectedQuantities?: Record<string, number> }
  >({
    method: "PATCH",
    url: ({ requestId }) => API_URLS.pickupRequests.answer(requestId),
    body: ({ approve, collectedQuantities }) => ({ approve, collectedQuantities }),
    invalidateKeys: [["notifications"], ["users"]],
  });
}
