import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AgencyUsage, AnalyticsDashboard, PeriodComparison } from "@/types";

export function useDashboardApi(range?: { from?: string; to?: string }, options?: { enabled?: boolean }) {
  const query = buildQuery({ from: range?.from, to: range?.to });
  return useApiQuery<AnalyticsDashboard>(
    ["admin", "dashboard", range?.from, range?.to],
    `${API_URLS.analytics.dashboard()}${query}`,
    { enabled: options?.enabled },
  );
}

export function useAnalyticsComparisonApi(range?: { from?: string; to?: string }) {
  const query = buildQuery({ from: range?.from, to: range?.to });
  return useApiQuery<PeriodComparison>(
    ["admin", "analytics-comparison", range?.from, range?.to],
    `${API_URLS.analytics.comparison()}${query}`,
  );
}

export function useAgencyUsageApi() {
  return useApiQuery<AgencyUsage>(["admin", "agency-usage"], API_URLS.analytics.usage());
}
