"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Lock, MapPinned } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useActiveAgentsApi } from "@/hooks/api/delivery/useActiveAgentsApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatRelativeTime, refField, refId, refName } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import type { MapMarker, MapRoute } from "./AgentsMapInner";

const AgentsMapInner = dynamic(() => import("./AgentsMapInner").then((m) => m.AgentsMapInner), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

const ACTIVE_STATUSES = ["in-transit", "partial-delivery"];
const QUEUE_STATUSES = ["assigned", "pickedup", ...ACTIVE_STATUSES];

export function LiveTrackingMap() {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasLiveTracking = agencyConfig?.features.liveTracking ?? false;
  const { data: agents, isLoading: isAgentsLoading } = useActiveAgentsApi();
  // A generous limit: this is every order currently "in play" agency-wide,
  // not paginated history — fine at demo/small-agency scale (see
  // frontend.md's note on this being a client-side join, not a backend
  // aggregate, for the same reason).
  const { data: orders, isLoading: isOrdersLoading } = useOrdersListApi({ limit: 200 });

  const isLoading = isAgentsLoading || isOrdersLoading;
  const queueOrders = (orders?.data ?? []).filter((o) => QUEUE_STATUSES.includes(o.status));

  const rows = (agents ?? []).map((agent) => {
    const ordersForAgent = queueOrders.filter((o) => refId(o.deliveryAgent) === agent._id);
    const activeOrder = ordersForAgent.find((o) => ACTIVE_STATUSES.includes(o.status)) ?? null;
    return { agent, orders: ordersForAgent, activeOrder };
  });

  const agentsWithLocation = rows.filter((r) => r.agent.currentLocation);

  const markers: MapMarker[] = [];
  const routes: MapRoute[] = [];

  for (const { agent, orders: agentOrders, activeOrder } of agentsWithLocation) {
    const loc = agent.currentLocation!;
    markers.push({
      id: `agent-${agent._id}`,
      lat: loc.lat,
      lng: loc.lng,
      kind: "agent",
      popup: activeOrder ? `${agent.name} → ${refName(activeOrder.consumer)}` : `${agent.name} (${t("Idle")})`,
    });

    for (const order of agentOrders) {
      const dest = refField<{ lat: number; lng: number }>(order.consumer, "location");
      if (!dest) continue;
      const isActive = order._id === activeOrder?._id;
      markers.push({
        id: `dest-${order._id}`,
        lat: dest.lat,
        lng: dest.lng,
        kind: isActive ? "active-destination" : "pending-destination",
        popup: `${refName(order.consumer)} — ${order.status}`,
      });
      if (isActive) {
        routes.push({
          id: `route-${order._id}`,
          positions: [
            [loc.lat, loc.lng],
            [dest.lat, dest.lng],
          ],
        });
      }
    }
  }

  // Defense in depth for direct navigation — the nav item itself is already
  // hidden when this add-on isn't active (see ADMIN_NAV_ITEMS).
  if (agencyConfig && !hasLiveTracking) {
    return (
      <EmptyState
        icon={Lock}
        title={t("Live Tracking isn't enabled for your agency")}
        description={t("Ask your platform administrator to add the Live Tracking add-on.")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Live Delivery Tracking")}
        description={t("Current agent locations, their order queue, and a route line to whoever they're actively delivering to.")}
      />

      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : agentsWithLocation.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title={t("No active deliveries")}
          description={t("Agents will appear here once they're out on a delivery and sharing their location.")}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-96 overflow-hidden rounded-md border lg:col-span-2">
            <AgentsMapInner markers={markers} routes={routes} />
          </div>
          <Card className="max-h-96 overflow-y-auto">
            <CardHeader>
              <CardTitle className="text-base">{t("Active Agents")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {agentsWithLocation.map(({ agent, orders: agentOrders, activeOrder }) => (
                <div key={agent._id} className="rounded-md border p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{agent.name}</p>
                    {activeOrder ? (
                      <Badge variant="outline">{t("On delivery")}</Badge>
                    ) : (
                      <Badge variant="secondary">{t("Idle")}</Badge>
                    )}
                  </div>
                  {activeOrder && (
                    <p className="text-xs text-muted-foreground">
                      {t("Delivering to")} {refName(activeOrder.consumer)}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {t("Updated")} {formatRelativeTime(agent.currentLocation!.updatedAt)}
                  </p>
                  {agentOrders.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t pt-2">
                      {agentOrders.map((order) => (
                        <li key={order._id} className="flex items-center justify-between text-xs">
                          <Link href={`/admin/orders/${order._id}`} className="hover:underline">
                            {refName(order.consumer)}
                          </Link>
                          <OrderStatusBadge status={order.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
