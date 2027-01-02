"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { DataTablePagination } from "@/components/DataTablePagination";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDebounce } from "@/hooks/utilities/useDebounce";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { formatCylinderMap, formatDate, formatMoney, refId, refName } from "@/utils/format";
import type { OrderStatus, PaymentStatus } from "@/types";
import { ORDER_STATUS_STYLES, PAYMENT_STATUS_STYLES } from "../util/statusStyles";
import { OrderStatusBadge, PaymentStatusBadge } from "./StatusBadge";
import { AssignAgentDialog } from "./AssignAgentDialog";
import { CancelOrderDialog } from "./CancelOrderDialog";
import { canCancelOrder } from "../util/partialOrder";
import { PlaceOrderDialog } from "./PlaceOrderDialog";
import { VerifyOrderButton } from "./VerifyOrderButton";

export function OrdersTable({
  initialStatus,
  initialFrom,
  initialTo,
}: { initialStatus?: string; initialFrom?: string; initialTo?: string } = {}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<OrderStatus | "all">((initialStatus as OrderStatus) ?? "all");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "all">("all");
  const [deliveryAgent, setDeliveryAgent] = useState<string>("all");
  // Seeded from an insight drill-down link (?from=&to=) when present — the
  // DateRangeFilter widget itself still defaults to showing "Last 30 days"
  // (it has no matching initial-value prop), so on a custom-period
  // drill-down the applied filter and the widget's own label can briefly
  // disagree until the admin touches it. Known, accepted cosmetic gap.
  const [dateRange, setDateRange] = useState<DateRange | null>(
    initialFrom && initialTo ? { from: initialFrom, to: initialTo } : null,
  );
  const [page, setPage] = useState(1);
  const limit = 20;
  const debouncedSearch = useDebounce(search, 300);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status: status === "all" ? undefined : status,
      paymentStatus: paymentStatus === "all" ? undefined : paymentStatus,
      deliveryAgent: deliveryAgent === "all" ? undefined : deliveryAgent,
      from: dateRange?.from,
      to: dateRange?.to,
      page,
      limit,
    }),
    [debouncedSearch, status, paymentStatus, deliveryAgent, dateRange, page],
  );

  const { data: orders, isLoading, refetch } = useOrdersListApi(filters);
  const { data: agents } = useUsersListApi("delivery_agent", { limit: 200 });
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasAnalyticsExport = agencyConfig?.features.analyticsExport ?? false;

  const exportUrl = `${API_URLS.orders.export()}${buildQuery({
    status: filters.status,
    paymentStatus: filters.paymentStatus,
    deliveryAgent: filters.deliveryAgent,
    from: filters.from,
    to: filters.to,
  })}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Orders")}
        help={TUTORIALS.admin.orders}
        description={t("View, filter, and manage every order placed by your customers.")}
        actions={
          <>
            {hasAnalyticsExport && <ExportCsvButton url={exportUrl} filename="orders.csv" />}
            <PlaceOrderDialog />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by customer, full phone, or order ID..."
          className="w-full sm:w-72"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as OrderStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Status")} className="w-40 max-md:min-w-36 max-md:flex-1">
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
        <Select
          value={paymentStatus}
          onValueChange={(v) => {
            setPaymentStatus(v as PaymentStatus | "all");
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Payment")} className="w-40 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Payment")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All payments")}</SelectItem>
            {Object.entries(PAYMENT_STATUS_STYLES).map(([value, style]) => (
              <SelectItem key={value} value={value}>
                {t(style.label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={deliveryAgent}
          onValueChange={(v) => {
            setDeliveryAgent(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Agent")} className="w-44 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Agent")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All agents")}</SelectItem>
            <SelectItem value="unassigned">{t("Unassigned")}</SelectItem>
            {agents?.data.map((agent) => (
              <SelectItem key={agent._id} value={agent._id}>
                {agent.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DateRangeFilter
          onChange={(range) => {
            setDateRange(range);
            setPage(1);
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !orders ? (
        <LoadError onRetry={refetch} />
      ) : orders?.data.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title={t("No orders found")}
          description={t("Try adjusting your search or filters, or place a new order.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Order")}</TableHead>
                <TableHead>{t("Cylinders")}</TableHead>
                <TableHead>{t("Agent")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Payment")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead>{t("Placed")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders?.data.map((order) => (
                <TableRow key={order._id}>
                  <TableCell>
                    <Link href={`/admin/orders/${order._id}`} className="group/link block">
                      <span className="font-semibold group-hover/link:underline">{refName(order.consumer)}</span>
                      <span className="block text-xs text-link">
                        #{order._id.slice(-6).toUpperCase()}
                        {order.area && <span className="text-muted-foreground"> · {order.area}</span>}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell label={t("Cylinders")} className="text-sm text-muted-foreground">
                    {formatCylinderMap(order.originQuantity)}
                  </TableCell>
                  <TableCell label={t("Agent")}>
                    {order.deliveryAgent ? (
                      <div className="flex items-center gap-2">
                        <span className="truncate">{refName(order.deliveryAgent)}</span>
                        {order.status === "assigned" && (
                          <AssignAgentDialog orderId={order._id} currentAgentId={refId(order.deliveryAgent)} />
                        )}
                      </div>
                    ) : order.status === "pending" ? (
                      <AssignAgentDialog orderId={order._id} />
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell label={t("Payment")}>
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </TableCell>
                  <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                  <TableCell label={t("Placed")} className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/admin/orders/${order._id}`}>{t("View")}</Link>
                      </Button>
                      {order.status === "delivered" && <VerifyOrderButton order={order} size="sm" label="Complete" />}
                      {canCancelOrder(order) && <CancelOrderDialog order={order} label="Cancel" variant="ghost" />}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataTablePagination
            page={orders?.page ?? 1}
            limit={orders?.limit ?? limit}
            total={orders?.total ?? 0}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
