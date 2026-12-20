"use client";

import Link from "next/link";
import { ChevronRight, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { NavigateButton } from "@/components/NavigateButton";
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
import { isDoneForAgent, sortStops } from "../util/agentRun";
import { CallButton } from "@/components/CallButton";
import { CashLink } from "./CashLink";
import { ClockInOutCard } from "./ClockInOutCard";
import { DutyCard } from "./DutyCard";
import { MyTargetsCard } from "./MyTargetsCard";
import { OrderActionButton } from "./OrderActionButton";

export function DeliveryRun() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useDeliveryOrdersListApi({ limit: 100 });
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const { data: nearby } = useDeliveryActiveByProximityApi(hasDeliveryPro);

  const orders = data?.data ?? [];
  const stops = sortStops(orders, nearby);
  const done = orders.filter(isDoneForAgent);
  const [next, ...later] = stops;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("My Deliveries")}
        description={data ? t("{{left}} to go, {{done}} delivered", { left: stops.length, done: done.length }) : undefined}
      />
      <DutyCard />

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : isError ? (
        <EmptyState
          icon={CircleCheck}
          title={t("Could not load your deliveries")}
          description={t("Check your internet connection and try again.")}
          action={<Button onClick={() => refetch()}>{t("Try again")}</Button>}
        />
      ) : next ? (
        <NextStopCard order={next.order} distanceKm={next.distanceKm} myOrders={orders} />
      ) : (
        <EmptyState
          icon={CircleCheck}
          title={t("No deliveries left")}
          description={t("New orders appear here when your agency gives them to you.")}
        />
      )}

      {/* Below the next stop: the cash matters once the run is over. */}
      <CashLink />

      {later.length > 0 && (
        <StopList
          title={t("After this")}
          stops={later.map(({ order, distanceKm }) => ({
            order,
            detail: [
              formatCylinderMap(order.quantity),
              distanceKm != null ? t("{{km}} km away", { km: distanceKm.toFixed(1) }) : refField<string>(order.consumer, "address"),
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

function NextStopCard({
  order,
  distanceKm,
  myOrders,
}: {
  order: Order;
  distanceKm: number | null;
  myOrders: Order[];
}) {
  const { t } = useTranslation();
  const phone = refField<string>(order.consumer, "phone");
  const address = refField<string>(order.consumer, "address");

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium text-muted-foreground">
            {t("Next stop")}
            {distanceKm != null && ` · ${t("{{km}} km away", { km: distanceKm.toFixed(1) })}`}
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

function StopList({ title, stops }: { title: string; stops: { order: Order; detail: string }[] }) {
  return (
    <Card className="pb-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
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
