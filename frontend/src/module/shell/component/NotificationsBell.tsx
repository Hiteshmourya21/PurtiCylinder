"use client";

import { NotificationsBellView } from "@/components/NotificationsBellView";
import {
  useNotificationsListApi,
  useUnreadNotificationCountApi,
  useMarkAllNotificationsReadApi,
  useMarkNotificationReadApi,
} from "@/hooks/api/notifications/useNotificationsApi";

export function NotificationsBell() {
  const { data: unread } = useUnreadNotificationCountApi();
  const { data: list } = useNotificationsListApi({ limit: 10 });
  const markRead = useMarkNotificationReadApi();
  const markAllRead = useMarkAllNotificationsReadApi();

  return (
    <NotificationsBellView
      basePath="/admin"
      unreadCount={unread?.count ?? 0}
      list={list}
      onOpen={(notification) => {
        if (!notification.isRead) markRead.mutate({ id: notification._id });
      }}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
