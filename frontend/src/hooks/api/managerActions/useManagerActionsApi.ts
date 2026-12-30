import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AuditLogEntry, PaginatedResult, PendingManagerAction } from "@/types";

// Admin's queue of manager requests awaiting a 2-step-verification decision.
export function usePendingManagerActionsApi(options?: { enabled?: boolean }) {
  return useApiQuery<PaginatedResult<PendingManagerAction>>(
    ["admin", "manager-actions", "pending"],
    API_URLS.managerActions.pending(),
    options,
  );
}

// A manager's own view of what they've submitted (any status).
export function useMyManagerActionsApi(options?: { enabled?: boolean }) {
  return useApiQuery<PaginatedResult<PendingManagerAction>>(
    ["admin", "manager-actions", "mine"],
    API_URLS.managerActions.mine(),
    options,
  );
}

export function useApproveManagerActionApi() {
  return useApiMutation<unknown, { id: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.managerActions.approve(variables.id),
    invalidateKeys: [
      ["notifications"],
      ["admin", "manager-actions"],
      ["admin", "audit-log"],
      ["admin", "orders"],
      ["admin", "users"],
      ["admin", "warehouses"],
    ],
  });
}

export function useRejectManagerActionApi() {
  return useApiMutation<unknown, { id: string; reason?: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.managerActions.reject(variables.id),
    body: ({ reason }) => ({ reason }),
    invalidateKeys: [
      ["notifications"],
      ["admin", "manager-actions"],
      ["admin", "audit-log"],
    ],
  });
}

// Admin-only — a manager's full "what did they do" trail. Optional
// managerId scopes it to one manager (the manager detail page's Audit
// Trail tab); omitted, it's every manager in the agency.
export function useAuditLogApi(managerId?: string, options?: { enabled?: boolean }) {
  const query = buildQuery({ managerId });
  return useApiQuery<PaginatedResult<AuditLogEntry>>(
    ["admin", "audit-log", managerId],
    `${API_URLS.managerActions.auditLog()}${query}`,
    options,
  );
}
