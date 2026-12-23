import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { SystemStats } from "@/types";

export function useSystemStatsApi() {
  return useApiQuery<SystemStats>(["platform", "system-stats"], API_URLS.systemStats());
}
