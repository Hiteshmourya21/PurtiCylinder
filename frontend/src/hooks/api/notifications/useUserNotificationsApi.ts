import { useFallbackInterval } from "@/hooks/realtime/useFallbackInterval";
import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AppNotification, Approvals, CustomerApproval, PaginatedResult } from "@/types";

export function useUserNotificationsListApi(params: { page?: number; limit?: number; unreadOnly?: boolean; exceptPending?: boolean } = {}) {
  const refetchInterval = useFallbackInterval(30_000);
  const query = buildQuery(params);
  return useApiQuery<PaginatedResult<AppNotification>>(
    ["user", "notifications", "list", JSON.stringify(params)],
    `${API_URLS.notifications.list()}${query}`,
    { refetchInterval },
  );
}

// Always asked again after a while: somebody else's answer sends no event here.
export function useUserApprovalsApi() {
  return useApiQuery<Approvals<CustomerApproval>>(["user", "notifications", "approvals"], API_URLS.approvals.list(), { refetchInterval: 60_000 });
}

export function useUserUnreadNotificationCountApi() {
  const refetchInterval = useFallbackInterval(30_000);
  return useApiQuery<{ count: number }>(
    ["user", "notifications", "unread-count"],
    `${API_URLS.notifications.unreadCount()}?exceptPending=true`,
    { refetchInterval },
  );
}

export function useUserMarkNotificationReadApi() {
  return useApiMutation<AppNotification, { id: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.notifications.markRead(variables.id),
    invalidateKeys: [["user", "notifications"]],
  });
}

export function useUserMarkAllNotificationsReadApi() {
  return useApiMutation<unknown, void>({
    method: "PATCH",
    url: API_URLS.notifications.markAllRead(),
    invalidateKeys: [["user", "notifications"]],
  });
}
