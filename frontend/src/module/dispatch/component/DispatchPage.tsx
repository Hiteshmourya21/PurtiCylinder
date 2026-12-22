"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAppSelector } from "@/redux/hooks";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { AreaPerformance } from "@/module/deliveryOps/component/AreaPerformance";
import { DeliveryExceptionCenter } from "@/module/deliveryOps/component/DeliveryExceptionCenter";
import { LiveTrackingMap } from "@/module/deliveryTracking/component/LiveTrackingMap";
import { DispatchBoard } from "./DispatchBoard";

const TAB_LABELS = { board: "Board", map: "Live map", problems: "Problems", areas: "By area" };
export type DispatchTab = keyof typeof TAB_LABELS;

// Everything about who delivers what, in one place. The board is for managers
// too; the other tabs are the owner's.
export function DispatchPage({ initialTab = "board" }: { initialTab?: string }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState(initialTab);
  const isAdmin = useAppSelector((state) => state.adminUser.user?.role === "admin");
  const { data: agencyConfig } = useAgencyConfigurationApi();

  if (!agencyConfig) return <Skeleton className="h-96 w-full" />;

  const { deliveryPro, liveTracking } = agencyConfig.features;
  const tabs = (Object.keys(TAB_LABELS) as DispatchTab[]).filter((key) =>
    key === "board" ? deliveryPro : isAdmin && (key === "map" ? liveTracking : deliveryPro),
  );
  if (tabs.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("Dispatch")} />
        <EmptyState
          icon={Lock}
          title={t("Delivery Pro isn't enabled for your agency")}
          description={t("Ask your platform administrator to add the Delivery Pro add-on.")}
        />
      </div>
    );
  }
  const active = tabs.find((key) => key === tab) ?? tabs[0];

  return (
    <div className="space-y-4">
      <PageHeader title={t("Dispatch")} description={t("Match waiting orders with the right agent and truck.")} />
      <Tabs value={active} onValueChange={setTab} className="gap-4">
        {tabs.length > 1 && (
          <TabsList>
            {tabs.map((key) => (
              <TabsTrigger key={key} value={key}>
                {t(TAB_LABELS[key])}
              </TabsTrigger>
            ))}
          </TabsList>
        )}
        <TabsContent value="board">
          <DispatchBoard />
        </TabsContent>
        <TabsContent value="map">
          <LiveTrackingMap />
        </TabsContent>
        <TabsContent value="problems">
          <DeliveryExceptionCenter />
        </TabsContent>
        <TabsContent value="areas">
          <AreaPerformance />
        </TabsContent>
      </Tabs>
    </div>
  );
}
