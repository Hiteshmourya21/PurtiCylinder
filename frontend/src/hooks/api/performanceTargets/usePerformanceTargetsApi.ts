import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { PerformanceTarget, PerformanceTargetPeriod } from "@/types";

// Admin view — one agent's targets (each with server-computed achievement).
export function useAgentTargetsApi(userId: string | undefined) {
  const query = buildQuery({ userId });
  return useApiQuery<PerformanceTarget[]>(
    ["admin", "performance-targets", userId],
    `${API_URLS.performanceTargets.list()}${query}`,
    { enabled: !!userId },
  );
}

interface CreateTargetPayload {
  userId: string;
  metricKey: string;
  period: PerformanceTargetPeriod;
  targetValue: number;
}

export function useCreateTargetApi() {
  return useApiMutation<PerformanceTarget, CreateTargetPayload>({
    method: "POST",
    url: API_URLS.performanceTargets.create(),
    invalidateKeys: [["admin", "performance-targets"]],
  });
}

export function useDeleteTargetApi() {
  return useApiMutation<void, { id: string }>({
    method: "DELETE",
    url: (variables) => API_URLS.performanceTargets.delete(variables.id),
    invalidateKeys: [["admin", "performance-targets"]],
  });
}
