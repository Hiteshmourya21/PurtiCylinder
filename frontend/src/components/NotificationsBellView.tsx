"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatRelativeTime } from "@/utils/format";
import { resolveNotificationLink } from "@/utils/notificationLink";
import type { AppNotification, PaginatedResult } from "@/types";

// Presentational notifications bell shared by every portal — each portal
// wires its own (differently authenticated) notifications hooks and passes
// the results in, and supplies `basePath` so a notification linking to an
// order/customer resolves inside the *current* portal (/admin, /user,
// /delivery all have their own order-detail routes).
export function NotificationsBellView({
  basePath,
  unreadCount,
  list,
  onOpen,
  onMarkAllRead,
  approvals,
}: {
  basePath: string;
  unreadCount: number;
  list: PaginatedResult<AppNotification> | undefined;
  onOpen: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
  // Requests that wait for this person's answer: always on top, read or not.
  approvals?: { total: number; onRefresh: () => void; rows: (close: () => void) => ReactNode };
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const waiting = approvals?.total ?? 0;
  const badgeCount = waiting + unreadCount;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) approvals?.onRefresh();
  }

  const linkFor = (notification: AppNotification) => resolveNotificationLink(basePath, notification);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative" aria-label={badgeCount > 0 ? t("Notifications, {{count}} new", { count: badgeCount }) : t("Notifications")}>
          <Bell className="h-4 w-4" />
          {badgeCount > 0 && (
            <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] font-medium text-white">
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className={waiting > 0 ? "w-[min(26rem,calc(100vw-1rem))] gap-0 p-0" : "w-80 gap-0 p-0"}>
        <div className="max-h-[min(36rem,75dvh)] overflow-y-auto">
          {approvals && waiting > 0 && (
            <section aria-label={t("Pending approvals")} className="space-y-2 border-b p-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                {t("Pending approvals")}
                <Badge variant="warning">{waiting}</Badge>
              </h2>
              <ul className="space-y-2">{approvals.rows(() => setOpen(false))}</ul>
            </section>
          )}
          <div className="flex items-center justify-between border-b px-3 py-2">
            <h2 className="text-sm font-medium">{waiting > 0 ? t("Other notifications") : t("Notifications")}</h2>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" className="h-auto p-0 text-xs" onClick={onMarkAllRead}>
                {t("Mark all read")}
              </Button>
            )}
          </div>
          <div>
            {!list || list.data.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("No notifications yet.")}</p>
            ) : (
              list.data.map((notification) => {
                const href = linkFor(notification);
                const content = (
                  <div
                    className={`border-b px-3 py-2 text-sm last:border-b-0 ${
                      notification.isRead ? "" : "bg-accent/50"
                    }`}
                  >
                    <p className="font-medium">{notification.title}</p>
                    <p className="text-xs text-muted-foreground">{notification.message}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {formatRelativeTime(notification.createdAt)}
                    </p>
                  </div>
                );
                return (
                  <div
                    key={notification._id}
                    onClick={() => {
                      onOpen(notification);
                      setOpen(false);
                    }}
                    className="cursor-pointer hover:bg-accent"
                  >
                    {href ? (
                      <Link href={href} className="block">
                        {content}
                      </Link>
                    ) : (
                      content
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
