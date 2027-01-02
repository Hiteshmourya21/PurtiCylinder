"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { CylinderHistory } from "./CylinderHistory";
import { CylinderOverview } from "./CylinderOverview";
import { CreateWarehouseDialog } from "./CreateWarehouseDialog";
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
        help={TUTORIALS.admin.stock}
        description={
          canAddMore
            ? t("Where your cylinders are, and how they got there.")
            : t("Your current plan allows one warehouse. Upgrade to add more.")
        }
        actions={canAddMore && <CreateWarehouseDialog />}
      />
      <Tabs defaultValue="where">
        <TabsList>
          <TabsTrigger value="where">{t("Where they are")}</TabsTrigger>
          <TabsTrigger value="movements">{t("Movements")}</TabsTrigger>
          <TabsTrigger value="warehouses">{t("Warehouses")}</TabsTrigger>
        </TabsList>
        <TabsContent value="where" className="pt-2">
          <CylinderOverview />
        </TabsContent>
        <TabsContent value="warehouses" className="pt-2">
          <WarehousesGrid />
        </TabsContent>
        <TabsContent value="movements" className="pt-2">
          <CylinderHistory />
        </TabsContent>
      </Tabs>
    </div>
  );
}
