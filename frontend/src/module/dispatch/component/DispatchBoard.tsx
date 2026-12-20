"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CircleCheck, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useManagerCan } from "@/hooks/utilities/useManagerCan";
import { useDispatchBoardApi } from "@/hooks/api/delivery/useDispatchBoardApi";
import { useAssignDeliveryAgentApi } from "@/hooks/api/orders/useOrdersApi";
import { AssignAgentDialog } from "@/module/orders/component/AssignAgentDialog";
import { isPendingManagerAction } from "@/utils/format";
import type { DispatchLane } from "@/types";
import { AgentLane } from "./AgentLane";
import { OrderCard } from "./OrderCard";

export function DispatchBoard() {
  const { t } = useTranslation();
  const can = useManagerCan();
  const { data, isLoading, isError, error, refetch } = useDispatchBoardApi();
  const assign = useAssignDeliveryAgentApi();
  const [draggedId, setDraggedId] = useState<string | null>(null);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (isError || !data) {
    return (
      <EmptyState
        title={t("Could not load the board")}
        description={error?.message}
        action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
      />
    );
  }

  function handleDrop(lane: DispatchLane) {
    const order = data?.waiting.find((waiting) => waiting._id === draggedId);
    setDraggedId(null);
    if (!order) return;
    assign.mutate(
      {
        orderId: order._id,
        deliveryAgentId: lane.agent._id,
        // Same as the Assign form, so a dropped order gets a delivery time too.
        ...(can("setPriority") ? { priority: order.priority ?? "normal" } : {}),
      },
      {
        onSuccess: (result) => {
          if (isPendingManagerAction(result)) toast.info(t("Submitted for admin approval."));
          else toast.success(t("Assigned to {{agent}}.", { agent: lane.agent.name }));
        },
      },
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            {t("Waiting for an agent")}
            <Badge variant={data.waitingTotal > 0 ? "info" : "secondary"}>{data.waitingTotal}</Badge>
          </CardTitle>
          {data.waiting.length > 0 && (
            <p className="hidden text-sm text-muted-foreground pointer-fine:block">
              {t("Drag an order onto an agent, or use the button.")}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {data.waiting.length === 0 ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <CircleCheck className="h-5 w-5 shrink-0" /> {t("Every order has an agent.")}
            </div>
          ) : (
            <ul className="space-y-2" aria-busy={assign.isPending}>
              {data.waiting.map((order) => (
                <OrderCard
                  key={order._id}
                  order={order}
                  draggable={!assign.isPending}
                  onDragStart={() => setDraggedId(order._id)}
                  onDragEnd={() => setDraggedId(null)}
                  action={<AssignAgentDialog orderId={order._id} />}
                />
              ))}
            </ul>
          )}
          {data.waitingTotal > data.waiting.length && (
            <p className="text-sm text-muted-foreground">
              {t("Showing {{count}} of {{total}}. Assign these to see the rest.", {
                count: data.waiting.length,
                total: data.waitingTotal,
              })}
            </p>
          )}
        </CardContent>
      </Card>

      {data.lanes.length === 0 ? (
        <EmptyState
          icon={Truck}
          title={t("No delivery agents yet")}
          description={t("Add an agent to start giving out orders.")}
        />
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.lanes.map((lane) => (
            <AgentLane
              key={lane.agent._id}
              lane={lane}
              isDropTarget={draggedId !== null}
              canReassign={can("reassignOrder")}
              onDropOrder={() => handleDrop(lane)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
