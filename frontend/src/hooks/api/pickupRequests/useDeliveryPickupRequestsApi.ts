import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { PaginatedResult, PickupRequest } from "@/types";

const KEY = ["delivery", "pickup-requests"];

export function useDeliveryPickupRequestsListApi(filters: { status?: string; limit?: number } = {}) {
  const query = buildQuery({ ...filters });
  return useApiQuery<PaginatedResult<PickupRequest>>(
    [...KEY, "list", JSON.stringify(filters)],
    `${API_URLS.pickupRequests.list()}${query}`,
  );
}

export function useCreatePickupRequestApi() {
  return useApiMutation<PickupRequest, { customerId: string; quantities: Record<string, number>; noPhone?: boolean }>({
    method: "POST",
    url: API_URLS.pickupRequests.create(),
    // Without a phone it can be collected at once, so the truck changes too.
    invalidateKeys: [["delivery"]],
  });
}
