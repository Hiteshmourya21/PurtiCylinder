"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpDown, ChevronRight, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { NavigateButton } from "@/components/NavigateButton";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useDeliveryActiveByProximityApi,
  useDeliveryOrdersListApi,
} from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { formatCylinderMap, formatDateTime, formatMoney, refField, refName } from "@/utils/format";
import { logNavigationStarted } from "@/utils/activityEventBatcher";
import type { GeoPoint, Order } from "@/types";
import { AgentVisits } from "@/module/cylinderProblems/component/AgentVisits";
import { useOwnStopOrder } from "../hooks/useOwnStopOrder";
import { isBeingDelivered, isDoneForAgent, isOnHold } from "../util/agentRun";
import { planRoute, type Stop } from "../util/route";
import { CallButton } from "@/components/CallButton";
import { CashLink } from "./CashLink";
import { ClockInOutCard } from "./ClockInOutCard";
import { DutyCard } from "./DutyCard";
import { LoadTruckCard } from "./LoadTruckCard";
import { MyTargetsCard } from "./MyTargetsCard";
import { OrderActionButton } from "./OrderActionButton";
import { ReorderStops } from "./ReorderStops";

export function DeliveryRun() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useDeliveryOrdersListApi({ limit: 100 });
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const canTakeOrders = agencyConfig?.businessConfig.agentsCanTakeOrders ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const { data: nearby } = useDeliveryActiveByProximityApi(hasDeliveryPro);

  const orders = data?.data ?? [];
  const { ownOrder, save } = useOwnStopOrder();
  const [isReordering, setIsReordering] = useState(false);
  const stops = planRoute(orders, nearby, ownOrder);
  const movable = stops.map((stop) => stop.order).filter((order) => !isBeingDelivered(order) && !isOnHold(order));
  const hasOwnOrder = movable.some((order) => ownOrder.includes(order._id));
  const done = orders.filter(isDoneForAgent);
  const [next, ...later] = stops;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("My Deliveries")}
        help={TUTORIALS.delivery.deliver}
        description={data ? t("{{left}} to go, {{done}} delivered", { left: stops.length, done: done.length }) : undefined}
      />
      <DutyCard />
      {data && <LoadTruckCard myOrders={orders} />}
      {data && <AgentVisits myOrders={orders} />}

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : !data ? (
        <EmptyState
          icon={CircleCheck}
          title={t("Could not load your deliveries")}
          description={t("Check your internet connection and try again.")}
          action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
        />
      ) : isReordering && movable.length > 1 ? (
        <ReorderStops orders={movable} onChange={save} onDone={() => setIsReordering(false)} />
      ) : next ? (
        <NextStopCard stop={next} myOrders={orders} />
      ) : (
        <EmptyState
          icon={CircleCheck}
          title={t("No deliveries left")}
          description={t("New orders appear here when your agency gives them to you.")}
          action={
            canTakeOrders && (
              <Button asChild>
                <Link href="/delivery/nearby">{t("Find an order")}</Link>
              </Button>
            )
          }
        />
      )}

      {/* Below the next stop: the cash matters once the run is over. */}
      <CashLink />

      {!isReordering && later.length > 0 && (
        <StopList
          title={t("After this")}
          action={
            <div className="flex flex-wrap justify-end gap-2">
              {hasOwnOrder && (
                <Button variant="ghost" size="sm" onClick={() => save([])}>
                  {hasDeliveryPro ? t("Nearest first") : t("Oldest first")}
                </Button>
              )}
              {movable.length > 1 && (
                <Button variant="outline" size="sm" onClick={() => setIsReordering(true)}>
                  <ArrowUpDown className="mr-1 h-4 w-4" /> {t("Change order")}
                </Button>
              )}
            </div>
          }
          stops={later.map((stop) => ({
            order: stop.order,
            detail: [
              formatCylinderMap(stop.order.quantity),
              distanceText(stop, t) ?? refField<string>(stop.order.consumer, "address"),
            ]
              .filter(Boolean)
              .join(" · "),
          }))}
        />
      )}

      {hasManagingPro && (
        <div className="grid gap-4 md:grid-cols-2">
          <ClockInOutCard />
          <MyTargetsCard />
        </div>
      )}

      {done.length > 0 && (
        <StopList
          title={t("Delivered")}
          stops={done.map((order) => ({
            order,
            detail: `${formatCylinderMap(order.originQuantity)} · ${formatDateTime(order.createdAt)}`,
          }))}
        />
      )}
    </div>
  );
}

function distanceText({ km, isFromStopBefore }: Stop, t: ReturnType<typeof useTranslation>["t"]): string | null {
  if (km === null) return null;
  return isFromStopBefore ? t("{{km}} km further", { km: km.toFixed(1) }) : t("{{km}} km away", { km: km.toFixed(1) });
}

function NextStopCard({ stop, myOrders }: { stop: Stop; myOrders: Order[] }) {
  const { t } = useTranslation();
  const { order } = stop;
  const distance = distanceText(stop, t);
  const phone = refField<string>(order.consumer, "phone");
  const address = refField<string>(order.consumer, "address");

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium text-muted-foreground">
            {t("Next stop")}
            {distance && ` · ${distance}`}
          </p>
          <OrderStatusBadge status={order.status} />
        </div>
        <div>
          <h2 className="text-2xl font-bold">
            <Link href={`/delivery/orders/${order._id}`}>{refName(order.consumer)}</Link>
          </h2>
          {address && <p className="text-muted-foreground">{address}</p>}
        </div>
        <div className="flex items-end justify-between gap-4">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {Object.entries(order.quantity)
              .filter(([, qty]) => qty > 0)
              .map(([type, qty]) => (
                <li key={type}>
                  <span className="block font-heading text-3xl leading-none font-extrabold tabular-nums">{qty}</span>
                  <span className="text-muted-foreground">{type} kg</span>
                </li>
              ))}
          </ul>
          <div className="text-right">
            <p className="text-muted-foreground">{t("To collect")}</p>
            <p className="font-heading text-xl font-bold tabular-nums">{formatMoney(order.amountRemaining)}</p>
            {order.promisedDeliveryBy && (
              <p className="text-muted-foreground">
                {t("By {{time}}", { time: formatDateTime(order.promisedDeliveryBy) })}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 *:flex-1 empty:hidden">
          <NavigateButton
            size="default"
            destination={refField<GeoPoint>(order.consumer, "location")}
            onNavigate={() => logNavigationStarted(order._id)}
          />
          {phone && <CallButton phone={phone} />}
        </div>
        <OrderActionButton order={order} myOrders={myOrders} />
      </CardContent>
    </Card>
  );
}

function StopList({
  title,
  action,
  stops,
}: {
  title: string;
  action?: ReactNode;
  stops: { order: Order; detail: string }[];
}) {
  return (
    <Card className="pb-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{title}</CardTitle>
        {action}
      </CardHeader>
      <ul className="divide-y border-t">
        {stops.map(({ order, detail }) => (
          <li key={order._id}>
            <Link
              href={`/delivery/orders/${order._id}`}
              className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-muted"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{refName(order.consumer)}</span>
                <span className="block truncate text-muted-foreground">{detail}</span>
              </span>
              <OrderStatusBadge status={order.status} />
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
