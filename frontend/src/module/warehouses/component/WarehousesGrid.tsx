"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { CreateWarehouseDialog } from "./CreateWarehouseDialog";
import { WarehouseActions } from "./WarehouseActions";

export function WarehousesGrid() {
  const { t } = useTranslation();
  const { data: warehouses, isLoading } = useWarehousesListApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();

  const canAddMore =
    !warehouses ||
    warehouses.length === 0 ||
    agencyConfig?.features.multiWarehouse;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{t("Warehouses")}</h1>
          {!canAddMore && (
            <p className="text-sm text-muted-foreground">
              {t(
                "Your current plan allows one warehouse. Upgrade to add more.",
              )}
            </p>
          )}
        </div>
        {canAddMore && <CreateWarehouseDialog />}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {warehouses?.map((warehouse) => {
            const filledStock = warehouse.filledStock ?? {};
            const emptyStock = warehouse.emptyStock ?? {};

            const types = Array.from(
              new Set([
                ...Object.keys(filledStock),
                ...Object.keys(emptyStock),
              ]),
            );

            return (
              <Card key={warehouse._id}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {warehouse.name}
                      {warehouse.isDefault && (
                        <Badge variant="secondary">{t("Default")}</Badge>
                      )}
                    </CardTitle>

                    {warehouse.address && (
                      <p className="text-sm text-muted-foreground">
                        {warehouse.address}
                      </p>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th className="pb-2 font-normal">
                          {t("Cylinder Type")}
                        </th>
                        <th className="pb-2 font-normal">{t("Filled")}</th>
                        <th className="pb-2 font-normal">{t("Empty")}</th>
                      </tr>
                    </thead>

                    <tbody>
                      {types.length === 0 && (
                        <tr>
                          <td
                            colSpan={3}
                            className="py-2 text-muted-foreground"
                          >
                            {t("No stock recorded yet.")}
                          </td>
                        </tr>
                      )}

                      {types.map((type) => (
                        <tr key={type} className="border-t">
                          <td className="py-1.5">{type}kg</td>
                          <td className="py-1.5">{filledStock[type] ?? 0}</td>
                          <td className="py-1.5">{emptyStock[type] ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <WarehouseActions warehouse={warehouse} />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
