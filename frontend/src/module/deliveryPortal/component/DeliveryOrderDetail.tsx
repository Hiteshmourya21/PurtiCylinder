"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, MapPin, Phone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { NavigateButton } from "@/components/NavigateButton";
import {
  useDeliveryOrderDetailApi,
  useDeliveryOrderActivityApi,
  useDeliveryOrdersListApi,
  useDeliveryPickupOrderApi,
  useDeliveryInTransitOrderApi,
} from "@/hooks/api/orders/useDeliveryOrdersApi";
import { formatCylinderMap, formatDateTime, formatMoney, refField, refName } from "@/utils/format";
import { logNavigationStarted } from "@/utils/activityEventBatcher";
import { OrderStatusBadge, PaymentStatusBadge } from "@/module/orders/component/StatusBadge";
import { CompleteDeliveryDialog } from "./CompleteDeliveryDialog";
import type { GeoPoint } from "@/types";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created",
  assigned: "Assigned to delivery agent",
  picked_up: "Picked up from warehouse",
  in_transit: "Out for delivery",
  delivered: "Delivered",
  partial_delivery: "Partially delivered",
  completed_partial: "Completed with fewer cylinders",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
  customer_verified: "Customer confirmed delivery",
  admin_verified: "Verified by admin",
};

export function DeliveryOrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading } = useDeliveryOrderDetailApi(orderId);
  const { data: activity } = useDeliveryOrderActivityApi(orderId);
  const { data: allMyOrders } = useDeliveryOrdersListApi({ limit: 100 });
  const pickup = useDeliveryPickupOrderApi();
  const inTransit = useDeliveryInTransitOrderApi();

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <p className="text-muted-foreground">{t("Order not found.")}</p>;

  const consumerPhone = refField<string>(order.consumer, "phone");
  const consumerAddress = refField<string>(order.consumer, "address");
  const hasAnotherActiveDelivery =
    allMyOrders?.data.some(
      (o) => o._id !== order._id && !o.restNotNeeded && ["in-transit", "partial-delivery"].includes(o.status),
    ) ?? false;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/delivery/orders"
          className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t("Back to my deliveries")}
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold">{refName(order.consumer)}</h1>
          <div className="flex items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{t("Customer")}</CardTitle>
          <NavigateButton
            destination={refField<GeoPoint>(order.consumer, "location")}
            onNavigate={() => logNavigationStarted(order._id)}
          />
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {consumerPhone && (
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted-foreground" /> {consumerPhone}
            </p>
          )}
          {consumerAddress && (
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground" /> {consumerAddress}
            </p>
          )}
          {!consumerPhone && !consumerAddress && <p className="text-muted-foreground">{t("No contact info on file.")}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Order details")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">{t("Cylinders to deliver")}</p>
            <p className="font-medium">{formatCylinderMap(order.quantity)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Total amount")}</p>
            <p className="font-medium">{formatMoney(order.totalAmount)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Amount remaining")}</p>
            <p className="font-medium">{formatMoney(order.amountRemaining)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Source warehouse")}</p>
            <p className="font-medium">{refName(order.sourceWarehouse)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        {order.status === "assigned" && (
          <Button
            disabled={pickup.isPending}
            onClick={() =>
              pickup.mutate({ orderId: order._id }, { onSuccess: () => toast.success(t("Marked as picked up.")) })
            }
          >
            {t("Start Pickup")}
          </Button>
        )}
        {order.status === "pickedup" && (
          <Button
            disabled={inTransit.isPending || hasAnotherActiveDelivery}
            title={hasAnotherActiveDelivery ? t("Finish your current delivery before starting another.") : undefined}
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
        {order.status === "pickedup" && hasAnotherActiveDelivery && (
          <p className="text-sm text-muted-foreground">
            {t("Finish your current delivery before starting another.")}
          </p>
        )}
        {order.status === "partial-delivery" && order.restNotNeeded && (
          <p className="text-sm text-muted-foreground">
            {t("The customer does not need the rest. Waiting for your agency to complete this order.")}
          </p>
        )}
        {["in-transit", "partial-delivery"].includes(order.status) && !order.restNotNeeded && (
          <CompleteDeliveryDialog order={order} />
        )}
        {order.status === "delivered" && (
          <p className="text-sm text-muted-foreground">
            {t("Delivered — waiting on customer and admin verification.")}
          </p>
        )}
        {order.status === "completed" && (
          <p className="text-sm text-green-600 dark:text-green-500">{t("This order is fully completed.")}</p>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Activity timeline")}</CardTitle>
        </CardHeader>
        <CardContent>
          {!activity || activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No activity recorded yet.")}</p>
          ) : (
            <ol className="space-y-4 border-l pl-4">
              {activity.map((event) => (
                <li key={event._id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-primary" />
                  <p className="text-sm font-medium">{t(EVENT_LABELS[event.type] ?? event.type)}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
