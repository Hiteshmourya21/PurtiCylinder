"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Lock, Receipt } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { DataTablePagination } from "@/components/DataTablePagination";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useTransactionsListApi } from "@/hooks/api/ledger/useLedgerApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { formatDateTime, formatMoney, refName } from "@/utils/format";
import type { LedgerEntryType } from "@/types";

const TYPE_LABELS: Record<LedgerEntryType, string> = {
  udhar_given: "Udhar given",
  payment_received: "Payment received",
  order_credit_charge: "Order charged to credit",
  adjustment: "Manual adjustment",
};

const TYPE_TONE: Record<LedgerEntryType, "default" | "secondary" | "destructive"> = {
  udhar_given: "destructive",
  payment_received: "default",
  order_credit_charge: "destructive",
  adjustment: "secondary",
};

export function TransactionsTable() {
  const { t } = useTranslation();
  const [type, setType] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [page, setPage] = useState(1);
  const limit = 25;

  const filters = useMemo(
    () => ({
      type: type === "all" ? undefined : type,
      from: dateRange?.from,
      to: dateRange?.to,
      page,
      limit,
    }),
    [type, dateRange, page],
  );

  const { data, isLoading } = useTransactionsListApi(filters);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const hasAnalyticsExport = agencyConfig?.features.analyticsExport ?? false;
  const exportUrl = `${API_URLS.ledger.transactionsExport()}${buildQuery({ type: filters.type, from: filters.from, to: filters.to })}`;

  // Defense in depth for direct navigation (bookmark, back button) — the
  // nav item itself is already hidden when this feature is off.
  if (agencyConfig && !hasUdhar) {
    return (
      <EmptyState
        icon={Lock}
        title={t("Udhar Management isn't included in your current plan")}
        description={t("Ask your platform administrator to enable it to see transactions here.")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Transactions")}
        description={t("Every udhar issuance, repayment, and credit charge across your agency.")}
        actions={hasAnalyticsExport && <ExportCsvButton url={exportUrl} filename="transactions.csv" />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={type}
          onValueChange={(v) => {
            setType(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder={t("Type")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All types")}</SelectItem>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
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
      ) : data?.data.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={t("No transactions found")}
          description={t("Try a different filter or date range.")}
        />
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Date")}</TableHead>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Type")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead className="text-right">{t("Balance after")}</TableHead>
                <TableHead>{t("Recorded by")}</TableHead>
                <TableHead>{t("Note")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((entry) => (
                <TableRow key={entry._id}>
                  <TableCell className="text-sm text-muted-foreground">{formatDateTime(entry.createdAt)}</TableCell>
                  <TableCell>
                    {typeof entry.customer === "string" ? (
                      "—"
                    ) : (
                      <Link href={`/admin/customers/${entry.customer._id}`} className="font-medium hover:underline">
                        {refName(entry.customer)}
                      </Link>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={TYPE_TONE[entry.type]}>{t(TYPE_LABELS[entry.type] ?? entry.type)}</Badge>
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(entry.amount)}</TableCell>
                  <TableCell className="text-right text-muted-foreground">{formatMoney(entry.balanceAfter)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{refName(entry.createdBy)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{entry.note ?? "—"}</TableCell>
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
