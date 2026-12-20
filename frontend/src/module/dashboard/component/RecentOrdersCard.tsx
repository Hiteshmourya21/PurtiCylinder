"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { formatDate, formatMoney, refName } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";

export function RecentOrdersCard() {
  const { t } = useTranslation();
  const { data, isLoading } = useOrdersListApi({ limit: 6 });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{t("Recent Orders")}</CardTitle>
        <Link href="/admin/orders" className="text-sm text-link hover:underline">
          {t("View all")}
        </Link>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : !data || data.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No orders yet.")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead>{t("Placed")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((order) => (
                <TableRow key={order._id}>
                  <TableCell>
                    <Link href={`/admin/orders/${order._id}`} className="font-medium hover:underline">
                      {refName(order.consumer)}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                  <TableCell label={t("Placed")} className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
