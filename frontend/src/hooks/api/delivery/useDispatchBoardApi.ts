import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { DispatchBoard } from "@/types";

// Under "orders", so assigning, cancelling or completing one refreshes it.
export function useDispatchBoardApi() {
  return useApiQuery<DispatchBoard>(["orders", "dispatch-board"], API_URLS.delivery.dispatchBoard(), {
    refetchInterval: 30_000,
  });
}
