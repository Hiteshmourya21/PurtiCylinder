"use client";

import { useState } from "react";
import { PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DataTablePagination } from "@/components/DataTablePagination";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserOrdersListApi } from "@/hooks/api/orders/useUserOrdersApi";
import type { OrderStatus } from "@/types";
import { ORDER_STATUS_STYLES } from "@/module/orders/util/statusStyles";
import { OrderRow } from "./OrderRow";

const PAGE_SIZE = 10;

export function UserOrdersList() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [page, setPage] = useState(1);
  const { data, isLoading, refetch } = useUserOrdersListApi({
    status: status === "all" ? undefined : status,
    page,
    limit: PAGE_SIZE,
  });

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Orders")} help={TUTORIALS.user.track} description={t("Every order you've placed, and where it stands.")} />

      <Select
        value={status}
        onValueChange={(v) => {
          setStatus(v as OrderStatus | "all");
          setPage(1);
        }}
      >
        <SelectTrigger className="w-full sm:w-48" aria-label={t("Status")}>
          <SelectValue />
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
      ) : !data ? (
        <EmptyState
          icon={PackageSearch}
          title={t("Could not load your orders")}
          description={t("Check your internet connection and try again.")}
          action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
        />
      ) : data.data.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title={t("No orders found")}
          description={status === "all" ? t("You haven't placed any orders yet.") : t("Try a different filter.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y">
            {data.data.map((order) => (
              <OrderRow key={order._id} order={order} />
            ))}
          </ul>
          <DataTablePagination page={data.page} limit={data.limit} total={data.total} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
