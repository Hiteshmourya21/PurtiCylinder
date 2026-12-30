"use client";

import { UserApprovals } from "@/module/userPortal/component/UserApprovals";
import { NotificationsBellView } from "@/components/NotificationsBellView";
import {
  useUserApprovalsApi,
  useUserNotificationsListApi,
  useUserUnreadNotificationCountApi,
  useUserMarkAllNotificationsReadApi,
  useUserMarkNotificationReadApi,
} from "@/hooks/api/notifications/useUserNotificationsApi";

export function UserNotificationsBell() {
  const { data: unread } = useUserUnreadNotificationCountApi();
  const { data: list } = useUserNotificationsListApi({ limit: 10, exceptPending: true });
  const { data: approvals, refetch } = useUserApprovalsApi();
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
      approvals={{
        total: approvals?.total ?? 0,
        onRefresh: refetch,
        rows: () => <UserApprovals approvals={approvals?.data ?? []} />,
      }}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
