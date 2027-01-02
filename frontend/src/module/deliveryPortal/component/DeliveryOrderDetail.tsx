"use client";

import { MapPin, Phone } from "lucide-react";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadError } from "@/components/LoadError";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { NavigateButton } from "@/components/NavigateButton";
import {
  useDeliveryOrderDetailApi,
  useDeliveryOrderActivityApi,
  useDeliveryOrdersListApi,
} from "@/hooks/api/orders/useDeliveryOrdersApi";
import { formatCylinderMap, formatDateTime, formatMoney, refField, refName } from "@/utils/format";
import { logNavigationStarted } from "@/utils/activityEventBatcher";
import { OrderStatusBadge, PaymentStatusBadge } from "@/module/orders/component/StatusBadge";
import { CallButton } from "@/components/CallButton";
import { isBeingDelivered } from "../util/agentRun";
import { AddDeliveryPhoto } from "./AddDeliveryPhoto";
import { SaveDoorLocation } from "./SaveDoorLocation";
import { OrderActionButton } from "./OrderActionButton";
import type { GeoPoint } from "@/types";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created",
  assigned: "Assigned to delivery agent",
  picked_up: "Picked up from warehouse",
  in_transit: "Out for delivery",
  delivered: "Delivered",
  partial_delivery: "Partially delivered",
  completed_partial: "Completed with fewer cylinders",
  completed_by_agent: "Completed by the agent",
  completion_requested: "Agent asked to complete the order",
  completion_rejected: "Not completed yet",
  extra_load_requested: "Extra cylinders requested",
  extra_load_approved: "Extra cylinders approved",
  extra_load_rejected: "Extra cylinders not approved",
  loaded_more: "More cylinders loaded",
  visit_failed: "Could not deliver",
  visit_again: "To be delivered again",
  location_saved: "Customer's place saved",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
  customer_verified: "Customer confirmed delivery",
  admin_verified: "Verified by admin",
};

export function DeliveryOrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading, error, refetch } = useDeliveryOrderDetailApi(orderId);
  const activityQuery = useDeliveryOrderActivityApi(orderId);
  const activity = activityQuery.data;
  const { data: allMyOrders } = useDeliveryOrdersListApi({ limit: 100 });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <LoadError error={error} notFound={t("Order not found.")} onRetry={refetch} />;

  const consumerPhone = refField<string>(order.consumer, "phone");
  const consumerAddress = refField<string>(order.consumer, "address");

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/delivery/orders", label: t("Back to my deliveries") }}
        title={refName(order.consumer)}
        help={TUTORIALS.delivery.deliver}
        actions={
          <>
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </>
        }
      />

      <OrderActionButton order={order} myOrders={allMyOrders?.data ?? []} />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">{t("Customer")}</CardTitle>
          <div className="flex gap-2">
            {consumerPhone && <CallButton phone={consumerPhone} />}
            <NavigateButton
              size="default"
              destination={refField<GeoPoint>(order.consumer, "location")}
              onNavigate={() => logNavigationStarted(order._id)}
            />
          </div>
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
          {!refField<GeoPoint>(order.consumer, "location") && isBeingDelivered(order) && (
            <SaveDoorLocation orderId={order._id} />
          )}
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
          {!!order.customerAdvance && (
            <div>
              <p className="text-xs text-muted-foreground">{t("Paid ahead by the customer")}</p>
              <p className="font-medium text-good">{formatMoney(order.customerAdvance)}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-muted-foreground">{t("Source warehouse")}</p>
            <p className="font-medium">{refName(order.sourceWarehouse)}</p>
          </div>
        </CardContent>
      </Card>

      <AddDeliveryPhoto orderId={order._id} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Activity timeline")}</CardTitle>
        </CardHeader>
        <CardContent>
          {!activity ? (
            <SectionPending query={activityQuery} />
          ) : activity.length === 0 ? (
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
