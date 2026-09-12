"use client";

import dynamic from "next/dynamic";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { MapPinned } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useActiveAgentsApi } from "@/hooks/api/delivery/useActiveAgentsApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { formatRelativeTime, refId, refName } from "@/utils/format";
import type { AgentMarker } from "./AgentsMapInner";

const AgentsMapInner = dynamic(() => import("./AgentsMapInner").then((m) => m.AgentsMapInner), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export function LiveTrackingMap() {
  const { t } = useTranslation();
  const { data: agents, isLoading: isAgentsLoading } = useActiveAgentsApi();
  const { data: orders, isLoading: isOrdersLoading } = useOrdersListApi({ limit: 100 });

  const isLoading = isAgentsLoading || isOrdersLoading;
  const activeOrders = (orders?.data ?? []).filter((o) => ["pickedup", "in-transit"].includes(o.status));

  const rows = (agents ?? []).map((agent) => {
    const order = activeOrders.find((o) => refId(o.deliveryAgent) === agent._id);
    return { agent, order };
  });

  const markers: AgentMarker[] = rows
    .filter((r) => r.agent.currentLocation)
    .map((r) => ({
      id: r.agent._id,
      name: r.agent.name,
      lat: r.agent.currentLocation!.lat,
      lng: r.agent.currentLocation!.lng,
      popup: r.order ? `${r.agent.name} → ${refName(r.order.consumer)}` : r.agent.name,
    }));

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Live Delivery Tracking")}
        description={t("Current locations of agents who are actively out on a delivery.")}
      />

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : markers.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title={t("No active deliveries")}
          description={t("Agents will appear here once they're out on a delivery and sharing their location.")}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-96 overflow-hidden rounded-md border lg:col-span-2">
            <AgentsMapInner markers={markers} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("Active Agents")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rows
                .filter((r) => r.agent.currentLocation)
                .map(({ agent, order }) => (
                  <div key={agent._id} className="rounded-md border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{agent.name}</p>
                      {order ? (
                        <Badge variant="outline">{t("On delivery")}</Badge>
                      ) : (
                        <Badge variant="secondary">{t("Idle")}</Badge>
                      )}
                    </div>
                    {order && (
                      <p className="text-xs text-muted-foreground">
                        {t("Delivering to")} {refName(order.consumer)}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {t("Updated")} {formatRelativeTime(agent.currentLocation!.updatedAt)}
                    </p>
                  </div>
                ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
