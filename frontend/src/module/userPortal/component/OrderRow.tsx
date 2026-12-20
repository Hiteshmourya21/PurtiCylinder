"use client";

import Link from "next/link";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { formatCylinderMap, formatDate, formatMoney } from "@/utils/format";
import type { Order } from "@/types";

export function OrderRow({ order }: { order: Order }) {
  const { t } = useTranslation();
  return (
    <li>
      <Link
        href={`/user/orders/${order._id}`}
        className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 hover:bg-muted"
      >
        <span className="min-w-0">
          <span className="block font-semibold">{formatCylinderMap(order.originQuantity)}</span>
          <span className="block text-sm text-muted-foreground">
            {t("Order")} #{order._id.slice(-6).toUpperCase()} · {formatDate(order.createdAt)}
          </span>
        </span>
        <span className="shrink-0 space-y-1 text-right">
          <span className="block font-semibold tabular-nums">{formatMoney(order.totalAmount)}</span>
          <OrderStatusBadge status={order.status} />
        </span>
      </Link>
    </li>
  );
}
