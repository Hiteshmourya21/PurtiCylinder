"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { stillToDeliver } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, formatDateTime, refName } from "@/utils/format";
import type { Order } from "@/types";

export function OrderCard({
  order,
  badge,
  action,
  draggable,
  onDragStart,
  onDragEnd,
}: {
  order: Order;
  badge?: ReactNode;
  action?: ReactNode;
  draggable?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}) {
  const { t } = useTranslation();
  const isUrgent = order.priority === "urgent" || !!order.delayFlaggedAt;

  return (
    <li
      draggable={draggable}
      onDragStart={(event) => {
        // Touch screens use the Assign button; a long press must stay a scroll.
        if (!window.matchMedia("(pointer: fine)").matches) return event.preventDefault();
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", order._id);
        // Chrome can cancel a drag when the page changes during this event.
        setTimeout(() => onDragStart?.());
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "space-y-2 rounded-lg border p-3",
        isUrgent ? "border-warn/30 bg-warn-bg" : "bg-muted/40",
        draggable && "pointer-fine:cursor-grab pointer-fine:active:cursor-grabbing",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/admin/orders/${order._id}`} draggable={false} className="tap font-semibold text-link hover:underline">
          #{order._id.slice(-6).toUpperCase()}
        </Link>
        <span className="flex flex-wrap gap-1.5">
          {order.delayFlaggedAt && <Badge variant="destructive">{t("Late")}</Badge>}
          {order.priority && order.priority !== "normal" && (
            <Badge variant={order.priority === "urgent" ? "destructive" : "warning"}>{t(order.priority)}</Badge>
          )}
          {badge}
        </span>
      </div>
      <div>
        <p className="font-medium break-words">{refName(order.consumer)}</p>
        <p className="text-sm text-muted-foreground">
          {[
            formatCylinderMap(stillToDeliver(order)),
            order.area,
            order.promisedDeliveryBy && t("By {{time}}", { time: formatDateTime(order.promisedDeliveryBy) }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {action && <div className="*:w-full">{action}</div>}
    </li>
  );
}
