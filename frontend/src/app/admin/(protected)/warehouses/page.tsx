"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { WarehousesGrid } from "@/module/warehouses/component/WarehousesGrid";
import { MovementsTable } from "@/module/warehouses/component/MovementsTable";

export default function WarehousesPage() {
  const { t } = useTranslation();
  return (
    <Tabs defaultValue="warehouses" className="space-y-4">
      <TabsList>
        <TabsTrigger value="warehouses">{t("Warehouses")}</TabsTrigger>
        <TabsTrigger value="movements">{t("Movements")}</TabsTrigger>
      </TabsList>
      <TabsContent value="warehouses">
        <WarehousesGrid />
      </TabsContent>
      <TabsContent value="movements">
        <MovementsTable />
      </TabsContent>
    </Tabs>
  );
}
