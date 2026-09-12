import { useApiQuery } from "@/hooks/utilities/user/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AppNotification, PaginatedResult } from "@/types";

export function useUserNotificationsListApi(params: { page?: number; limit?: number; unreadOnly?: boolean } = {}) {
  const query = buildQuery(params);
  return useApiQuery<PaginatedResult<AppNotification>>(
    ["user", "notifications", "list", JSON.stringify(params)],
    `${API_URLS.notifications.list()}${query}`,
    { refetchInterval: 30_000 },
  );
}

export function useUserUnreadNotificationCountApi() {
  return useApiQuery<{ count: number }>(
    ["user", "notifications", "unread-count"],
    API_URLS.notifications.unreadCount(),
    { refetchInterval: 30_000 },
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
