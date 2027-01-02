import type { KhataAmount } from "@/components/KhataAmountDialog";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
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

/** Customers who owe udhar, the most first. Always fresh: the office takes money too. */
export function useDeliveryDebtorsListApi(filters: { search?: string; limit: number }) {
  return useApiQuery<PaginatedResult<User>>(
    ["delivery", "customers", "debtors", JSON.stringify(filters)],
    `${API_URLS.users.list()}${buildQuery({ role: "consumer", owesUdhar: "true", ...filters })}`,
    { staleTime: 0 },
  );
}

export function useCollectUdharApi() {
  return useApiMutation<unknown, KhataAmount & { customerId: string }>({
    method: "POST",
    url: ({ customerId }) => API_URLS.ledger.collect(customerId),
    body: ({ customerId: _customerId, ...rest }) => rest,
    // The customer owes less, and the agent holds more cash.
    invalidateKeys: [["delivery", "customers"], ["delivery", "day-close"]],
  });
}
