"use client";

import { useMemo, useState } from "react";
import { History } from "lucide-react";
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
import { useMovementsListApi, useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { formatDateTime, refName } from "@/utils/format";
import type { InventoryMovementType } from "@/types";

const MOVEMENT_LABELS: Record<InventoryMovementType, string> = {
  filled_in: "Received filled from factory",
  empty_out: "Sent empties to factory",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
  order_dispatch: "Dispatched for order",
  order_return: "Returned from an order",
  manual_adjustment: "Manual adjustment",
  agent_empty_return: "Empties returned by agent",
  agent_filled_return: "Spare filled returned by agent",
  agent_faulty_return: "Faulty returned by agent",
  faulty_out: "Sent faulty to factory",
};

function signed(map?: Record<string, number> | null): string {
  if (!map) return "—";

  const entries = Object.entries(map).filter(([, v]) => v !== 0);
  if (entries.length === 0) return "—";

  return entries
    .map(([type, qty]) => `${qty > 0 ? "+" : ""}${qty} × ${type}kg`)
    .join(", ");
}


export function MovementsTable() {
  const { t } = useTranslation();
  const [type, setType] = useState<string>("all");
  const [warehouseId, setWarehouseId] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [page, setPage] = useState(1);
  const limit = 25;

  const filters = useMemo(
    () => ({
      type: type === "all" ? undefined : type,
      warehouseId: warehouseId === "all" ? undefined : warehouseId,
      from: dateRange?.from,
      to: dateRange?.to,
      page,
      limit,
    }),
    [type, warehouseId, dateRange, page],
  );

  const { data, isLoading, refetch } = useMovementsListApi(filters);
  const { data: warehouses } = useWarehousesListApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasAnalyticsExport = agencyConfig?.features.analyticsExport ?? false;
  const exportUrl = `${API_URLS.warehouses.movementsExport()}${buildQuery({
    type: filters.type,
    warehouseId: filters.warehouseId,
    from: filters.from,
    to: filters.to,
  })}`;

  return (
    <div className="space-y-4">
      <PageHeader
        inline
        title={t("Inventory Movements")}
        description={t("A complete audit trail of every stock change across your warehouses.")}
        actions={hasAnalyticsExport && <ExportCsvButton url={exportUrl} filename="inventory-movements.csv" />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={type}
          onValueChange={(v) => {
            setType(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Movement type")} className="w-56 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Movement type")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All movement types")}</SelectItem>
            {Object.entries(MOVEMENT_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {t(label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={warehouseId}
          onValueChange={(v) => {
            setWarehouseId(v);
            setPage(1);
          }}
        >
          <SelectTrigger aria-label={t("Warehouse")} className="w-56 max-md:min-w-36 max-md:flex-1">
            <SelectValue placeholder={t("Warehouse")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("All warehouses")}</SelectItem>
            {warehouses?.map((w) => (
              <SelectItem key={w._id} value={w._id}>
                {w.name}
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
          icon={History}
          title={t("No movements found")}
          description={t("Try a different filter, or come back after some inventory activity.")}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Date")}</TableHead>
                <TableHead>{t("Type")}</TableHead>
                <TableHead>{t("Warehouse")}</TableHead>
                <TableHead>{t("Filled change")}</TableHead>
                <TableHead>{t("Empty change")}</TableHead>
                <TableHead>{t("Faulty change")}</TableHead>
                <TableHead>{t("Related")}</TableHead>
                <TableHead>{t("Recorded by")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.data.map((movement) => (
                <TableRow key={movement._id}>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDateTime(movement.orderedAt)}
                  </TableCell>
                  <TableCell label={t("Type")}>
                    <Badge variant="outline">{t(MOVEMENT_LABELS[movement.type] ?? movement.type)}</Badge>
                  </TableCell>
                  <TableCell label={t("Warehouse")}>{refName(movement.warehouse)}</TableCell>
                  <TableCell label={t("Filled change")} className="text-sm">{signed(movement.filledChange)}</TableCell>
                  <TableCell label={t("Empty change")} className="text-sm">{signed(movement.emptyChange)}</TableCell>
                  <TableCell label={t("Faulty change")} className="text-sm">{signed(movement.faultyChange)}</TableCell>
                  <TableCell label={t("Related")} className="text-sm text-muted-foreground">
                    {movement.relatedWarehouse
                      ? refName(movement.relatedWarehouse)
                      : movement.relatedAgent
                        ? refName(movement.relatedAgent)
                        : movement.note
                          ? movement.note
                          : "—"}
                  </TableCell>
                  <TableCell label={t("Recorded by")} className="text-sm text-muted-foreground">{refName(movement.recordedBy)}</TableCell>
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
