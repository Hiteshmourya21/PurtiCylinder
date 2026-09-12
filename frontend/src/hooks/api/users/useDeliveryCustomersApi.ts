import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { PaginatedResult, User } from "@/types";

// The backend forces role=consumer for any delivery-agent caller regardless
// of what's passed here — an agent can only ever list customers this way.
export function useDeliveryCustomersListApi(filters: { search?: string; limit?: number } = {}) {
  const query = buildQuery({ role: "consumer", ...filters });
  return useApiQuery<PaginatedResult<User>>(
    ["delivery", "customers", JSON.stringify(filters)],
    `${API_URLS.users.list()}${query}`,
  );
}
