"use client";

import { TriangleAlert, Warehouse as WarehouseIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useLowStockApi, useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { WarehouseActions } from "./WarehouseActions";

export function WarehousesGrid() {
  const { t } = useTranslation();
  const { data: warehouses, isLoading, refetch } = useWarehousesListApi();
  const { data: lowStock } = useLowStockApi();

  if (isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }
  if (!warehouses) {
    return (
      <EmptyState
        icon={WarehouseIcon}
        title={t("Could not load the stock")}
        description={t("Check your internet connection and try again.")}
        action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      {lowStock?.map((item) => (
        <p key={item.cylinderType} className="flex items-center gap-2 rounded-lg bg-warn-bg px-4 py-3">
          <TriangleAlert className="h-4 w-4 shrink-0 text-warn" />
          <span>
            <b>{t("{{type}} kg is low", { type: item.cylinderType })}</b>{" "}
            {t("{{count}} filled left, alert level is {{threshold}}", {
              count: item.filledStock,
              threshold: item.threshold,
            })}
          </span>
        </p>
      ))}

      <div className="grid gap-4 lg:grid-cols-2">
        {warehouses.map((warehouse) => {
          const filled = warehouse.filledStock ?? {};
          const empty = warehouse.emptyStock ?? {};
          const faulty = warehouse.faultyStock ?? {};
          const hasFaulty = totalCylinders(faulty) > 0;
          const types = Array.from(
            new Set([...Object.keys(filled), ...Object.keys(empty), ...(hasFaulty ? Object.keys(faulty) : [])]),
          );

          return (
            <Card key={warehouse._id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {warehouse.name}
                  {warehouse.isDefault && <Badge variant="secondary">{t("Default")}</Badge>}
                </CardTitle>
                {warehouse.address && <p className="text-muted-foreground">{warehouse.address}</p>}
              </CardHeader>
              <CardContent className="space-y-4">
                {types.length === 0 ? (
                  <p className="text-muted-foreground">{t("No stock recorded yet.")}</p>
                ) : (
                  <table className="w-full tabular-nums">
                    <thead>
                      <tr className="text-right text-muted-foreground">
                        <th className="pb-2 text-left font-normal">{t("Cylinder Type")}</th>
                        <th className="pb-2 font-normal">{t("Filled")}</th>
                        <th className="pb-2 font-normal">{t("Empty")}</th>
                        {hasFaulty && <th className="pb-2 font-normal">{t("Faulty")}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {types.map((type) => (
                        <tr key={type} className="border-t text-right text-base">
                          <td className="py-2 text-left font-semibold">{type} kg</td>
                          <td className="py-2 font-semibold">{filled[type] ?? 0}</td>
                          <td className="py-2">{empty[type] ?? 0}</td>
                          {hasFaulty && <td className="py-2 text-destructive">{faulty[type] ?? 0}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <WarehouseActions warehouse={warehouse} />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
