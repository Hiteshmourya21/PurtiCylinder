import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";

export interface DeliveryOpsSummary {
  pendingCount: number;
  assignedCount: number;
  activeCount: number;
  delayedCount: number;
  agentWorkload: { agentId: string; name: string; activeOrderCount: number }[];
}

// Delivery Pro's ops dashboard — pending/assigned/active/delayed counts
// plus per-agent active-order workload (see DeliverySlaService.getOpsSummary).
export function useDeliveryOpsSummaryApi() {
  return useApiQuery<DeliveryOpsSummary>(["admin", "delivery-ops-summary"], API_URLS.delivery.opsSummary());
}
