import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";

interface DashboardResponse {
  ordersByStatus: Record<string, number>;
  revenue: { totalCollected: number; totalOrdered: number };
  counts: { consumers: number; deliveryAgents: number; warehouses: number };
  warehouses: { _id: string; name: string }[];
  udhar: { totalOutstanding: number; customersWithBalance: number };
}

export function useDashboardApi() {
  return useApiQuery<DashboardResponse>(["admin", "dashboard"], API_URLS.analytics.dashboard());
}
