import { useFallbackInterval } from "@/hooks/realtime/useFallbackInterval";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AppNotification, Approvals, OfficeApproval, PaginatedResult } from "@/types";

export function useNotificationsListApi(params: { page?: number; limit?: number; unreadOnly?: boolean; exceptPending?: boolean } = {}) {
  const refetchInterval = useFallbackInterval(30_000);
  const query = buildQuery(params);
  return useApiQuery<PaginatedResult<AppNotification>>(
    ["notifications", "list", JSON.stringify(params)],
    `${API_URLS.notifications.list()}${query}`,
    { refetchInterval },
  );
}

// Always asked again after a while: somebody else's answer sends no event here.
export function useApprovalsApi() {
  return useApiQuery<Approvals<OfficeApproval>>(["notifications", "approvals"], API_URLS.approvals.list(), { refetchInterval: 60_000 });
}

export function useUnreadNotificationCountApi() {
  const refetchInterval = useFallbackInterval(30_000);
  return useApiQuery<{ count: number }>(["notifications", "unread-count"], `${API_URLS.notifications.unreadCount()}?exceptPending=true`, {
    refetchInterval,
  });
}

export function useMarkNotificationReadApi() {
  return useApiMutation<AppNotification, { id: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.notifications.markRead(variables.id),
    invalidateKeys: [["notifications"]],
  });
}

export function useMarkAllNotificationsReadApi() {
  return useApiMutation<unknown, void>({
    method: "PATCH",
    url: API_URLS.notifications.markAllRead(),
    invalidateKeys: [["notifications"]],
  });
}
