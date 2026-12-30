import { useFallbackInterval } from "@/hooks/realtime/useFallbackInterval";
import { useApiQuery } from "@/hooks/utilities/delivery/useApiQuery";
import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import type { AppNotification, PaginatedResult } from "@/types";

export function useDeliveryNotificationsListApi(params: { page?: number; limit?: number; unreadOnly?: boolean; exceptPending?: boolean } = {}) {
  const refetchInterval = useFallbackInterval(30_000);
  const query = buildQuery(params);
  return useApiQuery<PaginatedResult<AppNotification>>(
    ["delivery", "notifications", "list", JSON.stringify(params)],
    `${API_URLS.notifications.list()}${query}`,
    { refetchInterval },
  );
}

export function useDeliveryUnreadNotificationCountApi() {
  const refetchInterval = useFallbackInterval(30_000);
  return useApiQuery<{ count: number }>(
    ["delivery", "notifications", "unread-count"],
    API_URLS.notifications.unreadCount(),
    { refetchInterval },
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
