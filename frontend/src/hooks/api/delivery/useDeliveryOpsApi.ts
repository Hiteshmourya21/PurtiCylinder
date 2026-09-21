import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AgentPerformanceMetrics, AreaPerformanceRow, DeliveryExceptions } from "@/types";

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

// Delivery Pro's Exception Center — see DeliverySlaService.getExceptions.
export function useDeliveryExceptionsApi() {
  return useApiQuery<DeliveryExceptions>(["admin", "delivery-exceptions"], API_URLS.delivery.exceptions());
}

export function useAgentDeliveryPerformanceApi(agentId: string, range: { from?: string; to?: string } = {}) {
  const query = buildQuery({ from: range.from, to: range.to });
  return useApiQuery<AgentPerformanceMetrics>(
    ["admin", "agent-delivery-performance", agentId, range.from, range.to],
    `${API_URLS.delivery.agentPerformance(agentId)}${query}`,
    { enabled: !!agentId },
  );
}

// Delivery Pro's area-wise performance breakdown — see DeliverySlaService.getAreaPerformance.
export function useAreaPerformanceApi(range: { from?: string; to?: string } = {}) {
  const query = buildQuery({ from: range.from, to: range.to });
  return useApiQuery<AreaPerformanceRow[]>(
    ["admin", "area-performance", range.from, range.to],
    `${API_URLS.delivery.areaPerformance()}${query}`,
  );
}
