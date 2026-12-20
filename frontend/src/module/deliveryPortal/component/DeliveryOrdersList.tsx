"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Package } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useDeliveryOrdersListApi,
  useDeliveryInTransitOrderApi,
} from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryPickupRequestsListApi } from "@/hooks/api/pickupRequests/useDeliveryPickupRequestsApi";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { NavigateButton } from "@/components/NavigateButton";
import { formatCylinderMap, formatMoney, refField, refName } from "@/utils/format";
import { logNavigationStarted } from "@/utils/activityEventBatcher";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { CompleteDeliveryDialog } from "./CompleteDeliveryDialog";
import { RequestPickupDialog } from "./RequestPickupDialog";
import { ReturnStockDialog } from "./ReturnStockDialog";
import { StartPickupButton } from "./StartPickupButton";
import { NearestDropCard } from "./NearestDropCard";
import { ClockInOutCard } from "./ClockInOutCard";
import { MyTargetsCard } from "./MyTargetsCard";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import type { GeoPoint } from "@/types";

const ACTIVE_DELIVERY_STATUSES = ["in-transit", "partial-delivery"];

export function DeliveryOrdersList() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<string>("active");

  const filters = useMemo(() => ({ status: status === "active" || status === "all" ? undefined : status, limit: 50 }), [status]);
  const { data, isLoading } = useDeliveryOrdersListApi(filters);
  // Unfiltered, just to know whether *any* order is already in-transit —
  // only one can be at a time, so "Start Delivery" elsewhere needs to know
  // regardless of which status view is currently showing.
  const { data: allMyOrders } = useDeliveryOrdersListApi({ limit: 100 });
  const { data: self } = useDeliverySelfApi();
  const { data: pickupRequests } = useDeliveryPickupRequestsListApi({ limit: 5 });
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const inTransit = useDeliveryInTransitOrderApi();

  const orders = (data?.data ?? []).filter((o) =>
    status === "active" ? !["delivered", "completed", "cancelled"].includes(o.status) : true,
  );
  const hasAnotherActiveDelivery = (orderId: string) =>
    allMyOrders?.data.some(
      (o) => o._id !== orderId && !o.restNotNeeded && ACTIVE_DELIVERY_STATUSES.includes(o.status),
    ) ?? false;

  // Filled cylinders on the truck that no loaded order needs.
  const loadedOrders = (allMyOrders?.data ?? []).filter(
    (o) => ["pickedup", ...ACTIVE_DELIVERY_STATUSES].includes(o.status) && !o.restNotNeeded,
  );
  const spareFilled = allMyOrders
    ? Object.fromEntries(
        Object.entries(self?.filledInventory ?? {}).map(([type, qty]) => [
          type,
          Math.max(0, qty - loadedOrders.reduce((sum, o) => sum + (o.quantity[type] ?? 0), 0)),
        ]),
      )
    : {};

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Deliveries")} description={t("Orders assigned to you.")} />

      {hasManagingPro && (
        <div className="grid gap-4 sm:grid-cols-2">
          <ClockInOutCard />
          <MyTargetsCard />
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{t("My Truck")}</CardTitle>
          <div className="flex gap-2 max-sm:w-full max-sm:flex-col">
            <RequestPickupDialog />
            <ReturnStockDialog kind="empty" available={self?.emptyInventory ?? {}} />
            {totalCylinders(spareFilled) > 0 && <ReturnStockDialog kind="filled" available={spareFilled} />}
          </div>
        </CardHeader>
        <CardContent className="flex gap-8 text-sm">
          <div>
            <p className="text-muted-foreground">{t("Filled")}</p>
            <p className="font-medium">{formatCylinderMap(self?.filledInventory)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">{t("Empty")}</p>
            <p className="font-medium">{formatCylinderMap(self?.emptyInventory)}</p>
          </div>
        </CardContent>
      </Card>

      {hasDeliveryPro && <NearestDropCard />}

      {pickupRequests && pickupRequests.data.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Recent Pickup Requests")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pickupRequests.data.map((r) => (
              <div key={r._id} className="flex items-center justify-between text-sm">
                <span>
                  {refName(r.customer)} — {r.cylinderTypes.map((type) => `${type}kg`).join(", ")}
                </span>
                <Badge
                  variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}
                >
                  {t(r.status === "pending" ? "Waiting" : r.status === "approved" ? "Approved" : "Declined")}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Select value={status} onValueChange={setStatus}>
        <SelectTrigger className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="active">{t("Active")}</SelectItem>
          <SelectItem value="all">{t("All")}</SelectItem>
          <SelectItem value="delivered">{t("Delivered")}</SelectItem>
          <SelectItem value="completed">{t("Completed")}</SelectItem>
        </SelectContent>
      </Select>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : orders.length === 0 ? (
        <EmptyState icon={Package} title={t("No deliveries")} description={t("You have no orders in this view.")} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Cylinders")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead className="text-right">{t("Amount")}</TableHead>
                <TableHead className="text-right">{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order._id}>
                  <TableCell>
                    <Link href={`/delivery/orders/${order._id}`} className="font-medium hover:underline">
                      {refName(order.consumer)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {typeof order.consumer !== "string" ? order.consumer.address : ""}
                    </p>
                  </TableCell>
                  <TableCell label={t("Cylinders")} className="text-sm text-muted-foreground">
                    {formatCylinderMap(order.originQuantity)}
                  </TableCell>
                  <TableCell label={t("Status")}>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {order.status === "assigned" && <StartPickupButton order={order} size="sm" />}
                      {order.status === "pickedup" && (
                        <Button
                          size="sm"
                          disabled={inTransit.isPending || hasAnotherActiveDelivery(order._id)}
                          title={
                            hasAnotherActiveDelivery(order._id)
                              ? t("Finish your current delivery before starting another.")
                              : undefined
                          }
                          onClick={() =>
                            inTransit.mutate(
                              { orderId: order._id },
                              { onSuccess: () => toast.success(t("Marked as out for delivery.")) },
                            )
                          }
                        >
                          {t("Start Delivery")}
                        </Button>
                      )}
                      {order.status === "partial-delivery" && order.restNotNeeded && (
                        <span className="self-center text-xs text-muted-foreground">{t("Waiting for agency")}</span>
                      )}
                      {ACTIVE_DELIVERY_STATUSES.includes(order.status) && !order.restNotNeeded && (
                        <CompleteDeliveryDialog order={order} />
                      )}
                      <NavigateButton
                        destination={refField<GeoPoint>(order.consumer, "location")}
                        variant="ghost"
                        iconOnly
                        onNavigate={() => logNavigationStarted(order._id)}
                      />
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/delivery/orders/${order._id}`}>{t("View")}</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
