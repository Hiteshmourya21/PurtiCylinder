"use client";

import { OfficeApprovals } from "@/module/today/component/OfficeApprovals";
import { NotificationsBellView } from "@/components/NotificationsBellView";
import {
  useApprovalsApi,
  useNotificationsListApi,
  useUnreadNotificationCountApi,
  useMarkAllNotificationsReadApi,
  useMarkNotificationReadApi,
} from "@/hooks/api/notifications/useNotificationsApi";

export function NotificationsBell() {
  const { data: unread } = useUnreadNotificationCountApi();
  const { data: list } = useNotificationsListApi({ limit: 10, exceptPending: true });
  const { data: approvals, refetch } = useApprovalsApi();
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
      approvals={{
        total: approvals?.total ?? 0,
        onRefresh: refetch,
        rows: (close) => <OfficeApprovals approvals={approvals?.data ?? []} onNavigate={close} />,
      }}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
