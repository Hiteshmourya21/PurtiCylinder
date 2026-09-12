"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatRelativeTime } from "@/utils/format";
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
}: {
  basePath: string;
  unreadCount: number;
  list: PaginatedResult<AppNotification> | undefined;
  onOpen: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  function linkFor(notification: AppNotification): string | null {
    if (notification.relatedOrder) return `${basePath}/orders/${notification.relatedOrder}`;
    if (notification.relatedCustomer) return `${basePath}/customers/${notification.relatedCustomer}`;
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-medium">{t("Notifications")}</span>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" className="h-auto p-0 text-xs" onClick={onMarkAllRead}>
              {t("Mark all read")}
            </Button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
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
      </PopoverContent>
    </Popover>
  );
}
