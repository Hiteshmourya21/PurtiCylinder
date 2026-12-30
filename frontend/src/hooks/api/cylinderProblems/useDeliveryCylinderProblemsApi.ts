import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { CylinderProblem, PaginatedResult } from "@/types";

const CHANGES = [
  ["delivery", "cylinder-problems"],
  ["delivery", "me"],
];

export function useDeliveryCylinderProblemsApi() {
  return useApiQuery<PaginatedResult<CylinderProblem>>(
    ["delivery", "cylinder-problems"],
    `${API_URLS.cylinderProblems.list()}${buildQuery({ status: "assigned" })}`,
  );
}

export function useLoadForProblemApi() {
  return useApiMutation<CylinderProblem, { id: string }>({
    method: "PATCH",
    url: ({ id }) => API_URLS.cylinderProblems.load(id),
    body: () => ({}),
    invalidateKeys: CHANGES,
  });
}

export function useCompleteCylinderProblemApi() {
  return useApiMutation<CylinderProblem, { id: string; otp: string }>({
    method: "PATCH",
    url: ({ id }) => API_URLS.cylinderProblems.complete(id),
    body: ({ otp }) => ({ otp }),
    invalidateKeys: CHANGES,
  });
}
