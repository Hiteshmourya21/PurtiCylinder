"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DataTablePagination } from "@/components/DataTablePagination";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserOrdersListApi } from "@/hooks/api/orders/useUserOrdersApi";
import { formatCylinderMap, formatDate, formatMoney, refName } from "@/utils/format";
import type { OrderStatus } from "@/types";
import { ORDER_STATUS_STYLES } from "@/module/orders/util/statusStyles";
import { OrderStatusBadge, PaymentStatusBadge } from "@/module/orders/component/StatusBadge";

export function UserOrdersList() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [page, setPage] = useState(1);
  const limit = 10;

  const filters = useMemo(
    () => ({ status: status === "all" ? undefined : status, page, limit }),
    [status, page],
  );
  const { data, isLoading } = useUserOrdersListApi(filters);

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Orders")} description={t("Every order you've placed, and where it stands.")} />

      <Select
        value={status}
        onValueChange={(v) => {
          setStatus(v as OrderStatus | "all");
          setPage(1);
        }}
      >
        <SelectTrigger className="w-48">
          <SelectValue placeholder={t("Status")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("All statuses")}</SelectItem>
          {Object.entries(ORDER_STATUS_STYLES).map(([value, style]) => (
            <SelectItem key={value} value={value}>
              {t(style.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : data?.data.length === 0 ? (
        <EmptyState icon={PackageSearch} title={t("No orders found")} description={t("Try a different filter.")} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Cylinders")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Payment")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead>{t("Agent")}</TableHead>
                <TableHead>{t("Placed")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((order) => (
                <TableRow key={order._id}>
                  <TableCell>
                    <Link href={`/user/orders/${order._id}`} className="font-medium hover:underline">
                      {formatCylinderMap(order.originQuantity)}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell label={t("Payment")}>
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </TableCell>
                  <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                  <TableCell label={t("Agent")} className="text-sm text-muted-foreground">
                    {order.deliveryAgent ? refName(order.deliveryAgent) : "—"}
                  </TableCell>
                  <TableCell label={t("Placed")} className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataTablePagination
            page={data?.page ?? 1}
            limit={data?.limit ?? limit}
            total={data?.total ?? 0}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
