"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { CreateWarehouseDialog } from "./CreateWarehouseDialog";
import { MovementsTable } from "./MovementsTable";
import { WarehousesGrid } from "./WarehousesGrid";

export function StockPage() {
  const { t } = useTranslation();
  const { data: warehouses } = useWarehousesListApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const canAddMore = !warehouses || warehouses.length === 0 || agencyConfig?.features.multiWarehouse;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Stock")}
        description={
          canAddMore
            ? t("Filled and empty cylinders in each warehouse.")
            : t("Your current plan allows one warehouse. Upgrade to add more.")
        }
        actions={canAddMore && <CreateWarehouseDialog />}
      />
      <Tabs defaultValue="warehouses">
        <TabsList>
          <TabsTrigger value="warehouses">{t("Warehouses")}</TabsTrigger>
          <TabsTrigger value="movements">{t("Movements")}</TabsTrigger>
        </TabsList>
        <TabsContent value="warehouses" className="pt-2">
          <WarehousesGrid />
        </TabsContent>
        <TabsContent value="movements" className="pt-2">
          <MovementsTable />
        </TabsContent>
      </Tabs>
    </div>
  );
}
