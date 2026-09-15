"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Lock, MapPinned, X } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useActiveAgentsApi } from "@/hooks/api/delivery/useActiveAgentsApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { cn } from "@/lib/utils";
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

  // Selecting an agent (map marker or sidebar row) shows their FULL order
  // queue and lets the admin switch which one's route is drawn, instead of
  // only ever seeing the single "active" delivery — the rest of the fleet
  // stays visible (for spatial context) but collapses back to just their
  // active-delivery route, to avoid a screen full of crossing lines.
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const isLoading = isAgentsLoading || isOrdersLoading;
  const queueOrders = (orders?.data ?? []).filter((o) => QUEUE_STATUSES.includes(o.status));

  const rows = (agents ?? []).map((agent) => {
    const ordersForAgent = queueOrders.filter((o) => refId(o.deliveryAgent) === agent._id);
    const activeOrder = ordersForAgent.find((o) => ACTIVE_STATUSES.includes(o.status)) ?? null;
    return { agent, orders: ordersForAgent, activeOrder };
  });

  const agentsWithLocation = rows.filter((r) => r.agent.currentLocation);
  const selectedRow = agentsWithLocation.find((r) => r.agent._id === selectedAgentId) ?? null;

  function selectAgent(agentId: string) {
    const row = agentsWithLocation.find((r) => r.agent._id === agentId);
    setSelectedAgentId(agentId);
    setSelectedOrderId(row?.activeOrder?._id ?? row?.orders[0]?._id ?? null);
  }

  function clearSelection() {
    setSelectedAgentId(null);
    setSelectedOrderId(null);
  }

  const markers: MapMarker[] = [];
  const routes: MapRoute[] = [];
  let flyToTarget: [number, number] | null = null;

  for (const { agent, orders: agentOrders, activeOrder } of agentsWithLocation) {
    const loc = agent.currentLocation!;
    const isSelectedAgent = agent._id === selectedAgentId;
    if (isSelectedAgent) flyToTarget = [loc.lat, loc.lng];

    markers.push({
      id: `agent-${agent._id}`,
      lat: loc.lat,
      lng: loc.lng,
      kind: "agent",
      selected: isSelectedAgent,
      popup: activeOrder ? `${agent.name} → ${refName(activeOrder.consumer)}` : `${agent.name} (${t("Idle")})`,
    });

    // Only the selected agent's full queue is drawn; everyone else just
    // shows their single active delivery, same as before selection existed.
    const ordersToShow = isSelectedAgent ? agentOrders : activeOrder ? [activeOrder] : [];
    for (const order of ordersToShow) {
      const dest = refField<{ lat: number; lng: number }>(order.consumer, "location");
      if (!dest) continue;
      const isActiveOrder = order._id === activeOrder?._id;
      const isChosenRoute = isSelectedAgent ? order._id === selectedOrderId : isActiveOrder;
      // The amber "selected" pin is reserved for an explicit drill-down
      // choice (clicking a non-active order in the sidebar) — the default
      // overview (nothing selected) always shows an active delivery as red,
      // never amber, even though it's also "the chosen route" in that case.
      const isExplicitlySelected = isSelectedAgent && order._id === selectedOrderId && !isActiveOrder;

      markers.push({
        id: `dest-${order._id}`,
        lat: dest.lat,
        lng: dest.lng,
        kind: isExplicitlySelected ? "selected-destination" : isActiveOrder ? "active-destination" : "pending-destination",
        popup: `${refName(order.consumer)} — ${order.status}`,
      });

      if (isChosenRoute) {
        routes.push({
          id: `route-${order._id}`,
          positions: [
            [loc.lat, loc.lng],
            [dest.lat, dest.lng],
          ],
          // A queued (not-yet-active) order previewed by clicking it gets a
          // dashed line — visually "this is a possible route", not the one
          // the agent is actually driving right now.
          dashed: !isActiveOrder,
        });
      }
    }
  }

  function handleMarkerClick(id: string) {
    if (id.startsWith("agent-")) selectAgent(id.slice("agent-".length));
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
        description={t("Current agent locations, their order queue, and a route line to whoever they're actively delivering to. Click an agent to see their full queue and switch between routes.")}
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
            <AgentsMapInner markers={markers} routes={routes} flyToTarget={flyToTarget} onMarkerClick={handleMarkerClick} />
          </div>
          <Card className="max-h-96 overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                {selectedRow ? selectedRow.agent.name : t("Active Agents")}
              </CardTitle>
              {selectedRow && (
                <Button variant="ghost" size="icon-sm" onClick={clearSelection} aria-label={t("Show all")}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedRow ? (
                // Drill-down view: every order this agent has, clickable to
                // switch which route is drawn on the map.
                <>
                  {selectedRow.orders.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("No orders in this agent's queue.")}</p>
                  ) : (
                    selectedRow.orders.map((order) => {
                      const isActiveOrder = order._id === selectedRow.activeOrder?._id;
                      const isChosen = order._id === selectedOrderId;
                      return (
                        <button
                          key={order._id}
                          type="button"
                          onClick={() => setSelectedOrderId(order._id)}
                          className={cn(
                            "block w-full rounded-md border p-2 text-left text-sm transition-colors",
                            isChosen ? "border-primary bg-primary/5" : "hover:bg-accent",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{refName(order.consumer)}</span>
                            <div className="flex items-center gap-1.5">
                              {isActiveOrder && <Badge variant="outline">{t("Active")}</Badge>}
                              <OrderStatusBadge status={order.status} />
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                  <Link
                    href={`/admin/delivery-agents/${selectedRow.agent._id}`}
                    className="block text-center text-xs text-primary hover:underline"
                  >
                    {t("View agent profile")}
                  </Link>
                </>
              ) : (
                // Overview: every agent, each row selectable.
                agentsWithLocation.map(({ agent, orders: agentOrders, activeOrder }) => (
                  <button
                    key={agent._id}
                    type="button"
                    onClick={() => selectAgent(agent._id)}
                    className="block w-full rounded-md border p-3 text-left text-sm hover:bg-accent"
                  >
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
                    {agentOrders.length > 1 && (
                      <p className="mt-1 text-xs text-primary">
                        {t("{{count}} orders in queue — click to see all", { count: agentOrders.length })}
                      </p>
                    )}
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
