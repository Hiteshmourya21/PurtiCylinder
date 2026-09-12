"use client";

import { NotificationsBellView } from "@/components/NotificationsBellView";
import {
  useUserNotificationsListApi,
  useUserUnreadNotificationCountApi,
  useUserMarkAllNotificationsReadApi,
  useUserMarkNotificationReadApi,
} from "@/hooks/api/notifications/useUserNotificationsApi";

export function UserNotificationsBell() {
  const { data: unread } = useUserUnreadNotificationCountApi();
  const { data: list } = useUserNotificationsListApi({ limit: 10 });
  const markRead = useUserMarkNotificationReadApi();
  const markAllRead = useUserMarkAllNotificationsReadApi();

  return (
    <NotificationsBellView
      basePath="/user"
      unreadCount={unread?.count ?? 0}
      list={list}
      onOpen={(notification) => {
        if (!notification.isRead) markRead.mutate({ id: notification._id });
      }}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
