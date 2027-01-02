"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { DateRangeFilter, presetToRange } from "@/components/DateRangeFilter";
import { EmptyState } from "@/components/EmptyState";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { FeedPager, type FeedPosition } from "@/components/FeedPager";
import { LoadError } from "@/components/LoadError";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { API_URLS, buildQuery } from "@/config/apiUrls";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useCylinderHistoryApi } from "@/hooks/api/cylinderStock/useCylinderStockApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { CylinderHistoryGroup, CylinderHistoryRow } from "@/types";
import { formatDate } from "@/utils/format";
import { CylinderHistoryItem } from "./CylinderHistoryItem";

const ALL = "all";
// English keys, translated where they are shown.
const GROUPS: { value: CylinderHistoryGroup | typeof ALL; label: string }[] = [
  { value: ALL, label: "All" },
  { value: "factory", label: "Factory" },
  { value: "agents", label: "Agents" },
  { value: "customers", label: "Customers" },
  { value: "warehouses", label: "Between warehouses" },
  { value: "corrections", label: "Corrections" },
];

/** Every move of a cylinder, as a sentence, under its day. */
export function CylinderHistory() {
  const { t } = useTranslation();
  const [range, setRange] = useState(() => presetToRange("30d"));
  const [group, setGroup] = useState<(typeof GROUPS)[number]["value"]>(ALL);
  const [warehouseId, setWarehouseId] = useState(ALL);
  const [passed, setPassed] = useState<FeedPosition[]>([]);
  const { data: warehouses } = useWarehousesListApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const warehouse = warehouseId === ALL ? undefined : warehouseId;
  const { data, isLoading, refetch } = useCylinderHistoryApi({
    range,
    group: group === ALL ? undefined : group,
    warehouseId: warehouse,
    after: passed.at(-1),
  });

  const days: { day: string; rows: CylinderHistoryRow[] }[] = [];
  for (const row of data?.data ?? []) {
    const day = formatDate(row.at);
    if (days.at(-1)?.day === day) days.at(-1)!.rows.push(row);
    else days.push({ day, rows: [row] });
  }

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t("Movement type")} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {GROUPS.map(({ value, label }) => (
          <Button
            key={value}
            size="sm"
            variant={group === value ? "default" : "outline"}
            aria-pressed={group === value}
            className="shrink-0 rounded-full"
            onClick={() => {
              setGroup(value);
              setPassed([]);
            }}
          >
            {t(label)}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(warehouses?.length ?? 0) > 1 && (
          <Select
            value={warehouseId}
            onValueChange={(next) => {
              setWarehouseId(next);
              setPassed([]);
            }}
          >
            <SelectTrigger aria-label={t("Warehouse")} className="w-52 max-md:min-w-36 max-md:flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("All warehouses")}</SelectItem>
              {warehouses?.map((row) => (
                <SelectItem key={row._id} value={row._id}>
                  {row.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <DateRangeFilter
          onChange={(next) => {
            setRange(next);
            setPassed([]);
          }}
        />
        {agencyConfig?.features.analyticsExport && (
          <ExportCsvButton
            url={`${API_URLS.warehouses.movementsExport()}${buildQuery({ warehouseId: warehouse, ...range })}`}
            filename="inventory-movements.csv"
          />
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <LoadError onRetry={refetch} />
      ) : days.length === 0 ? (
        <EmptyState
          icon={History}
          title={t("No movements found")}
          description={t("Try a different filter, or come back after some inventory activity.")}
        />
      ) : (
        days.map(({ day, rows }) => (
          <section key={day} className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">{day}</h2>
            <ul className="divide-y rounded-xl border bg-card">
              {rows.map((row) => (
                <CylinderHistoryItem key={row._id} row={row} />
              ))}
            </ul>
          </section>
        ))
      )}
      <FeedPager passed={passed} onChange={setPassed} page={data} />
    </div>
  );
}
