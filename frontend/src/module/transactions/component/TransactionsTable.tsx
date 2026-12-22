"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Receipt } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { LoadError } from "@/components/LoadError";
import { EmptyState } from "@/components/EmptyState";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { DataTablePagination } from "@/components/DataTablePagination";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { usePaymentsListApi, type PaymentFilters } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { PAYMENT_METHOD_LABEL } from "@/constant/paymentMethod";
import { formatDateTime, formatMoney } from "@/utils/format";

export function TransactionsTable({
  initialFrom,
  initialTo,
}: { initialFrom?: string; initialTo?: string } = {}) {
  const { t } = useTranslation();
  const [method, setMethod] = useState<string>("all");
  const [verified, setVerified] = useState<PaymentFilters["verified"]>("verified");
  // See OrdersTable's identical prop for the DateRangeFilter-widget-label
  // caveat when seeded this way.
  const [dateRange, setDateRange] = useState<DateRange | null>(
    initialFrom && initialTo ? { from: initialFrom, to: initialTo } : null,
  );
  const [page, setPage] = useState(1);
  const limit = 25;

  const filters = useMemo(
    () => ({
      method: method === "all" ? undefined : method,
      verified,
      from: dateRange?.from,
      to: dateRange?.to,
      page,
      limit,
    }),
    [method, verified, dateRange, page],
  );

  const { data, isLoading, refetch } = usePaymentsListApi(filters);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasAnalyticsExport = agencyConfig?.features.analyticsExport ?? false;
  const exportUrl = `${API_URLS.orders.paymentsExport()}${buildQuery({
    method: filters.method,
    verified: filters.verified,
    from: filters.from,
    to: filters.to,
  })}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Payments")}
        description={t("Every payment collected on an order — cash, UPI, card, or credit.")}
        actions={hasAnalyticsExport && <ExportCsvButton url={exportUrl} filename="payments.csv" />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={verified ?? "verified"}
          onValueChange={(v) => {
            setVerified(v as PaymentFilters["verified"]);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Status")} className="w-64 max-md:min-w-36 max-md:flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="verified">{t("Verified & completed orders only")}</SelectItem>
            <SelectItem value="unverified">{t("Pending admin verification only")}</SelectItem>
            <SelectItem value="all">{t("All payments")}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={method}
          onValueChange={(v) => {
            setMethod(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Method")} className="w-48 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Method")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All methods")}</SelectItem>
            {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {t(label)}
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
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : data?.data.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={t("No payments found")}
          description={t("Try a different filter or date range.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Date")}</TableHead>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Method")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Collected by")}</TableHead>
                <TableHead>{t("Order")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((entry) => (
                <TableRow key={entry._id}>
                  <TableCell className="text-sm text-muted-foreground">{formatDateTime(entry.collectedAt)}</TableCell>
                  <TableCell label={t("Customer")}>
                    <Link href={`/admin/customers/${entry.consumer._id}`} className="font-medium hover:underline">
                      {entry.consumer.name}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Method")}>
                    <Badge variant="secondary">{t(PAYMENT_METHOD_LABEL[entry.method] ?? entry.method)}</Badge>
                  </TableCell>
                  <TableCell label={t("Amount")} className="text-right">{formatMoney(entry.amount)}</TableCell>
                  <TableCell label={t("Status")}>
                    <Badge variant={entry.verified ? "default" : "outline"}>
                      {entry.verified ? t("Verified") : t("Pending verification")}
                    </Badge>
                  </TableCell>
                  <TableCell label={t("Collected by")} className="text-sm text-muted-foreground">{entry.deliveryAgent?.name ?? "—"}</TableCell>
                  <TableCell label={t("Order")}>
                    <Link href={`/admin/orders/${entry.order}`} className="text-link hover:underline">
                      #{entry.order.slice(-6).toUpperCase()}
                    </Link>
                  </TableCell>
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
