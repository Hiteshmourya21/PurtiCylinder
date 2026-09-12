import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AnalyticsDashboard } from "@/types";

export function useDashboardApi(range?: { from?: string; to?: string }) {
  const query = buildQuery({ from: range?.from, to: range?.to });
  return useApiQuery<AnalyticsDashboard>(
    ["admin", "dashboard", range?.from, range?.to],
    `${API_URLS.analytics.dashboard()}${query}`,
  );
}
