import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AppNotification, PaginatedResult } from "@/types";

export function useDeliveryNotificationsListApi(params: { page?: number; limit?: number; unreadOnly?: boolean } = {}) {
  const query = buildQuery(params);
  return useApiQuery<PaginatedResult<AppNotification>>(
    ["delivery", "notifications", "list", JSON.stringify(params)],
    `${API_URLS.notifications.list()}${query}`,
    { refetchInterval: 30_000 },
  );
}

export function useDeliveryUnreadNotificationCountApi() {
  return useApiQuery<{ count: number }>(
    ["delivery", "notifications", "unread-count"],
    API_URLS.notifications.unreadCount(),
    { refetchInterval: 30_000 },
  );
}

export function useDeliveryMarkNotificationReadApi() {
  return useApiMutation<AppNotification, { id: string }>({
    method: "PATCH",
    url: (variables) => API_URLS.notifications.markRead(variables.id),
    invalidateKeys: [["delivery", "notifications"]],
  });
}

export function useDeliveryMarkAllNotificationsReadApi() {
  return useApiMutation<unknown, void>({
    method: "PATCH",
    url: API_URLS.notifications.markAllRead(),
    invalidateKeys: [["delivery", "notifications"]],
  });
}
