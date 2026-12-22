"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { AssignAgentDialog } from "@/module/orders/component/AssignAgentDialog";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap } from "@/utils/format";
import type { DispatchLane } from "@/types";
import { missingOnTruck } from "../util/truckLoad";
import { OrderCard } from "./OrderCard";

// One agent: what is on the truck against what their stops need, then the stops.
export function AgentLane({
  lane,
  isDropTarget,
  canReassign,
  onDropOrder,
}: {
  lane: DispatchLane;
  // A waiting order is being dragged right now.
  isDropTarget: boolean;
  canReassign: boolean;
  onDropOrder: () => void;
}) {
  const { t } = useTranslation();
  const [isOver, setIsOver] = useState(false);
  const { agent, filledInventory, needed, stops } = lane;
  const types = [...new Set([...Object.keys(filledInventory), ...Object.keys(needed)])]
    .filter((type) => filledInventory[type] > 0 || needed[type] > 0)
    .sort((a, b) => Number(a) - Number(b));
  const missing = missingOnTruck(filledInventory, needed);

  return (
    <Card
      role="group"
      aria-label={agent.name}
      onDragOver={(event) => {
        if (!isDropTarget) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setIsOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsOver(false);
        if (isDropTarget) onDropOrder();
      }}
      className={cn(
        "gap-3 px-4",
        isDropTarget && "outline-2 outline-offset-2 outline-dashed outline-border",
        isDropTarget && isOver && "bg-accent outline-primary",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/admin/delivery-agents/${agent._id}`}
            className="tap block truncate font-heading text-base font-bold hover:underline"
          >
            {agent.name}
          </Link>
          <p className="text-sm text-muted-foreground">
            {stops.length === 1 ? t("1 stop") : t("{{count}} stops", { count: stops.length })}
          </p>
        </div>
        {lane.clockedIn === false ? (
          <Badge variant="warning">{t("Not clocked in today")}</Badge>
        ) : lane.isAvailable ? (
          <Badge>{t("Available")}</Badge>
        ) : (
          <Badge variant="secondary">{t("On delivery")}</Badge>
        )}
      </div>

      {types.length > 0 ? (
        <ul className="space-y-1.5 text-sm" aria-label={t("On the truck")}>
          {types.map((type) => {
            const loaded = filledInventory[type] ?? 0;
            const need = needed[type] ?? 0;
            return (
              <li key={type}>
                <div className="flex justify-between gap-2">
                  <span>{type} kg</span>
                  <span className={cn("tabular-nums", need > loaded ? "font-semibold text-warn" : "text-muted-foreground")}>
                    {t("{{loaded}} loaded, {{needed}} needed", { loaded, needed: need })}
                  </span>
                </div>
                <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", need > loaded ? "bg-warn" : "bg-good")}
                    style={{ width: `${need === 0 ? 100 : Math.min(100, (loaded / need) * 100)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("The truck is empty.")}</p>
      )}
      {totalCylinders(missing) > 0 && (
        <p className="text-sm font-medium text-warn">
          {t("Still to load: {{quantity}}", { quantity: formatCylinderMap(missing) })}
        </p>
      )}

      {stops.length > 0 && (
        <ul className="space-y-2">
          {stops.map((order) => (
            <OrderCard
              key={order._id}
              order={order}
              badge={<OrderStatusBadge status={order.status} />}
              action={
                canReassign &&
                order.status === "assigned" && <AssignAgentDialog orderId={order._id} currentAgentId={agent._id} />
              }
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
