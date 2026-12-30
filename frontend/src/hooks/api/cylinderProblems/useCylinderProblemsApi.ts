import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { CylinderProblem, PaginatedResult, ReportCylinderProblem } from "@/types";

// Under "orders", so a live update of an order refreshes these too.
const KEY = ["orders", "cylinder-problems"];

export function useCylinderProblemsApi(filters: { orderId?: string; status?: string }) {
  return useApiQuery<PaginatedResult<CylinderProblem>>(
    [...KEY, JSON.stringify(filters)],
    `${API_URLS.cylinderProblems.list()}${buildQuery({ ...filters })}`,
  );
}

export function useReportCylinderProblemApi() {
  return useApiMutation<CylinderProblem, ReportCylinderProblem>({
    method: "POST",
    url: API_URLS.cylinderProblems.list(),
    invalidateKeys: [["orders"]],
  });
}

export function useAssignCylinderProblemApi() {
  return useApiMutation<CylinderProblem, { id: string; agentId: string }>({
    method: "PATCH",
    url: ({ id }) => API_URLS.cylinderProblems.assign(id),
    body: ({ agentId }) => ({ agentId }),
    invalidateKeys: [["orders"], ["notifications"]],
  });
}

export function useRejectCylinderProblemApi() {
  return useApiMutation<CylinderProblem, { id: string; note: string }>({
    method: "PATCH",
    url: ({ id }) => API_URLS.cylinderProblems.reject(id),
    body: ({ note }) => ({ note }),
    invalidateKeys: [["orders"], ["notifications"]],
  });
}
