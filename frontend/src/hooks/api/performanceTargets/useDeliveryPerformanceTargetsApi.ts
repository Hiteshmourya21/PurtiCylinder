import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { PerformanceTarget } from "@/types";

// A delivery agent's own targets — GET /performance-targets with no userId
// resolves to "mine" for a delivery-agent caller (see PerformanceTargetsController).
export function useMyTargetsApi() {
  return useApiQuery<PerformanceTarget[]>(["delivery", "performance-targets"], API_URLS.performanceTargets.list());
}
