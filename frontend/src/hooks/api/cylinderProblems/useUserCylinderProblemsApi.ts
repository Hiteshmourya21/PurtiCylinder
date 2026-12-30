import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { CylinderProblem, PaginatedResult, ReportCylinderProblem } from "@/types";

export function useUserCylinderProblemsApi(orderId: string) {
  return useApiQuery<PaginatedResult<CylinderProblem>>(
    ["user", "cylinder-problems", orderId],
    `${API_URLS.cylinderProblems.list()}${buildQuery({ orderId })}`,
  );
}

export function useUserReportCylinderProblemApi() {
  return useApiMutation<CylinderProblem, ReportCylinderProblem>({
    method: "POST",
    url: API_URLS.cylinderProblems.list(),
    invalidateKeys: [
      ["user", "cylinder-problems"],
      ["user", "orders"],
    ],
  });
}
