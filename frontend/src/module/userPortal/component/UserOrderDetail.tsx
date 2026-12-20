"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, KeyRound, MapPin, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import {
  useUserOrderDetailApi,
  useUserOrderActivityApi,
  useUserOrderTrackingApi,
  useUserVerifyOrderApi,
} from "@/hooks/api/orders/useUserOrdersApi";
import { formatCylinderMap, formatDateTime, formatMoney, formatRelativeTime, refName } from "@/utils/format";
import { OrderStatusBadge, PaymentStatusBadge } from "@/module/orders/component/StatusBadge";
import { OrderInvoice } from "@/module/orders/component/OrderInvoice";
import { totalCylinders } from "@/module/orders/util/partialOrder";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created",
  assigned: "Assigned to delivery agent",
  picked_up: "Picked up from warehouse",
  in_transit: "Out for delivery",
  delivered: "Delivered",
  partial_delivery: "Partially delivered",
  completed_partial: "Order completed",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
  customer_verified: "You confirmed this delivery",
  admin_verified: "Order completed",
};

export function UserOrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading } = useUserOrderDetailApi(orderId);
  const { data: activity } = useUserOrderActivityApi(orderId);
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const verifyDelivery = useUserVerifyOrderApi();
  const isActiveDelivery = order ? ["pickedup", "in-transit", "partial-delivery"].includes(order.status) : false;
  const { data: tracking } = useUserOrderTrackingApi(orderId, {
    refetchInterval: isActiveDelivery ? 60_000 : undefined,
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <p className="text-muted-foreground">{t("Order not found.")}</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/user/orders"
          className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t("Back to my orders")}
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">
              {t("Order")} #{order._id.slice(-6).toUpperCase()}
            </h1>
            <p className="text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</p>
          </div>
          <div className="flex items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
        </div>
      </div>

      {order.closedShort && (
        <p className="rounded-md border bg-muted/50 p-3 text-sm">
          {t("You ordered {{ordered}} and received {{delivered}}. The bill is for {{delivered}} only.", {
            ordered: totalCylinders(order.closedShort.orderedQuantity),
            delivered: totalCylinders(order.originQuantity),
          })}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("Order details")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">{t("Cylinders ordered")}</p>
                <p className="font-medium">
                  {formatCylinderMap(order.closedShort?.orderedQuantity ?? order.originQuantity)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Remaining to deliver")}</p>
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
                <p className="text-xs text-muted-foreground">{t("Delivery agent")}</p>
                <p className="font-medium">{order.deliveryAgent ? refName(order.deliveryAgent) : t("Not assigned yet")}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("Order status")}</CardTitle>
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

          {order.status === "delivered" && !order.customerVerifiedAt && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4" /> {t("Confirm your delivery")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  {t("Please confirm you received your cylinders so we can close out this order.")}
                </p>
                <Button
                  disabled={verifyDelivery.isPending}
                  onClick={() =>
                    verifyDelivery.mutate(
                      { orderId: order._id },
                      { onSuccess: () => toast.success(t("Thanks for confirming!")) },
                    )
                  }
                >
                  {t("Confirm Delivery")}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {order.deliveryOtp && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <KeyRound className="h-4 w-4" /> {t("Delivery OTP")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-widest">{order.deliveryOtp}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Read this out to the delivery agent when they arrive to confirm your delivery.")}
                </p>
              </CardContent>
            </Card>
          )}

          {isActiveDelivery && tracking?.agent && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="h-4 w-4" /> {t("Your delivery")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="font-medium">{tracking.agent.name}</p>
                {tracking.agent.phone && <p className="text-muted-foreground">{tracking.agent.phone}</p>}
                {tracking.agent.location ? (
                  <p className="text-xs text-muted-foreground">
                    {t("Location updated")} {formatRelativeTime(tracking.agent.location.updatedAt)}
                  </p>
                ) : (
                  <p className="text-muted-foreground">{t("Waiting for the agent's location...")}</p>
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
