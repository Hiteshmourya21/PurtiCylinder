"use client";

import { NotificationsBellView } from "@/components/NotificationsBellView";
import {
  useDeliveryNotificationsListApi,
  useDeliveryUnreadNotificationCountApi,
  useDeliveryMarkAllNotificationsReadApi,
  useDeliveryMarkNotificationReadApi,
} from "@/hooks/api/notifications/useDeliveryNotificationsApi";

export function DeliveryNotificationsBell() {
  const { data: unread } = useDeliveryUnreadNotificationCountApi();
  const { data: list } = useDeliveryNotificationsListApi({ limit: 10 });
  const markRead = useDeliveryMarkNotificationReadApi();
  const markAllRead = useDeliveryMarkAllNotificationsReadApi();

  return (
    <NotificationsBellView
      basePath="/delivery"
      unreadCount={unread?.count ?? 0}
      list={list}
      onOpen={(notification) => {
        if (!notification.isRead) markRead.mutate({ id: notification._id });
      }}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
