"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatCylinderMap, formatDate, formatMoney } from "@/utils/format";
import type { Order } from "@/types";
import { OrderStatusBadge } from "./StatusBadge";

const FIRST_ROWS = 10;

// Orders of one customer or one agent, inside their own page.
export function OrderHistoryTable({ orders, emptyText }: { orders: Order[]; emptyText: string }) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);

  if (orders.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <div className="space-y-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("Order")}</TableHead>
            <TableHead>{t("Cylinders")}</TableHead>
            <TableHead>{t("Status")}</TableHead>
            <TableHead className="text-right">{t("Amount")}</TableHead>
            <TableHead>{t("Placed")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(showAll ? orders : orders.slice(0, FIRST_ROWS)).map((order) => (
            <TableRow key={order._id}>
              <TableCell>
                <Link href={`/admin/orders/${order._id}`} className="font-semibold text-link hover:underline">
                  #{order._id.slice(-6).toUpperCase()}
                </Link>
              </TableCell>
              <TableCell label={t("Cylinders")}>{formatCylinderMap(order.originQuantity)}</TableCell>
              <TableCell label={t("Status")}>
                <OrderStatusBadge status={order.status} />
              </TableCell>
              <TableCell label={t("Amount")} className="text-right tabular-nums">
                {formatMoney(order.totalAmount)}
              </TableCell>
              <TableCell label={t("Placed")} className="text-muted-foreground">
                {formatDate(order.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!showAll && orders.length > FIRST_ROWS && (
        <Button variant="outline" className="w-full" onClick={() => setShowAll(true)}>
          {t("Show all {{count}}", { count: orders.length })}
        </Button>
      )}
    </div>
  );
}
