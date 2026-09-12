"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import {
  useOrderDetailApi,
  useOrderActivityApi,
  useOrderTrackingApi,
  useCancelOrderApi,
} from "@/hooks/api/orders/useOrdersApi";
import { formatCylinderMap, formatDateTime, formatMoney, formatRelativeTime, refName } from "@/utils/format";
import { OrderStatusBadge, PaymentStatusBadge } from "./StatusBadge";
import { AssignAgentDialog } from "./AssignAgentDialog";
import { OrderInvoice } from "./OrderInvoice";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created",
  assigned: "Assigned to delivery agent",
  picked_up: "Picked up from warehouse",
  in_transit: "Out for delivery",
  delivered: "Delivered",
  partial_delivery: "Partially delivered",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
};

export function OrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading } = useOrderDetailApi(orderId);
  const { data: activity } = useOrderActivityApi(orderId);
  const isActiveDelivery = order ? ["pickedup", "in-transit"].includes(order.status) : false;
  const { data: tracking } = useOrderTrackingApi(orderId, {
    refetchInterval: isActiveDelivery ? 60_000 : undefined,
  });
  const cancelOrder = useCancelOrderApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <p className="text-muted-foreground">{t("Order not found.")}</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/orders"
            className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {t("Back to orders")}
          </Link>
          <h1 className="text-2xl font-semibold">
            {t("Order")} #{order._id.slice(-6).toUpperCase()}
          </h1>
          <p className="text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
          {order.status !== "delivered" && order.status !== "cancelled" && (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              disabled={cancelOrder.isPending}
              onClick={() =>
                cancelOrder.mutate(
                  { orderId: order._id },
                  { onSuccess: () => toast.success(t("Order cancelled.")) },
                )
              }
            >
              {t("Cancel order")}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("Order details")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">{t("Customer")}</p>
                <p className="font-medium">{refName(order.consumer)}</p>
                <p className="text-sm text-muted-foreground">
                  {typeof order.consumer !== "string" ? order.consumer.phone : ""}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Delivery agent")}</p>
                {order.deliveryAgent ? (
                  <>
                    <p className="font-medium">{refName(order.deliveryAgent)}</p>
                    <p className="text-sm text-muted-foreground">
                      {typeof order.deliveryAgent !== "string" ? order.deliveryAgent.phone : ""}
                    </p>
                  </>
                ) : order.status === "pending" ? (
                  <AssignAgentDialog orderId={order._id} />
                ) : (
                  <p className="text-sm text-muted-foreground">{t("Not assigned")}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Cylinders ordered")}</p>
                <p className="font-medium">{formatCylinderMap(order.originQuantity)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Cylinders remaining to deliver")}</p>
                <p className="font-medium">{formatCylinderMap(order.quantity)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Total amount")}</p>
                <p className="font-medium">{formatMoney(order.totalAmount)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Collected / Remaining")}</p>
                <p className="font-medium">
                  {formatMoney(order.amountCollected)} / {formatMoney(order.amountRemaining)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Source warehouse")}</p>
                <p className="font-medium">{refName(order.sourceWarehouse)}</p>
              </div>
            </CardContent>
          </Card>

          {order.paymentHistory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t("Payment history")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {order.paymentHistory.map((p, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {formatDateTime(p.collectedAt)} · {t(p.method)}
                      {p.receiptNumber ? ` · ${p.receiptNumber}` : ""}
                    </span>
                    <span className="font-medium">{formatMoney(p.amount)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t("Activity timeline")}</CardTitle>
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
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(event.createdAt)}
                        {event.actor ? ` · ${refName(event.actor)}` : ""}
                      </p>
                      {event.note && <p className="mt-0.5 text-sm text-muted-foreground">{event.note}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {isActiveDelivery && tracking?.agent && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="h-4 w-4" /> {t("Live delivery tracking")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium">{tracking.agent.name}</p>
                {tracking.agent.location ? (
                  <>
                    <p className="text-muted-foreground">
                      {t("Last known location")}: {tracking.agent.location.lat.toFixed(5)},{" "}
                      {tracking.agent.location.lng.toFixed(5)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("Updated")} {formatRelativeTime(tracking.agent.location.updatedAt)}
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">{t("Location not shared yet.")}</p>
                )}
              </CardContent>
            </Card>
          )}

          <OrderInvoice order={order} agencyName={agencyConfig?.agency.name} />
        </div>
      </div>
    </div>
  );
}
