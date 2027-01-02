"use client";

import { DeliveryPhotosCard } from "@/components/DeliveryPhotosCard";
import { useUserOrderPhotosApi } from "@/hooks/api/orders/useDeliveryPhotosApi";
import { toast } from "sonner";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/LoadError";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import {
  useUserOrderDetailApi,
  useUserOrderActivityApi,
  useUserOrderTrackingApi,
  useUserTaxInvoiceApi,
  useUserVerifyOrderApi,
} from "@/hooks/api/orders/useUserOrdersApi";
import { FAILED_VISIT_LABEL } from "@/constant/failedVisit";
import { MyProblemsCard } from "@/module/cylinderProblems/component/MyProblemsCard";
import type { OrderEvent, OrderStatus } from "@/types";
import { formatCylinderMap, formatDateTime, formatMoney, refName } from "@/utils/format";
import { OrderStatusBadge, PaymentStatusBadge } from "@/module/orders/component/StatusBadge";
import { DeliveryMapCard } from "@/module/orders/component/DeliveryMapCard";
import { OrderStepper } from "@/module/orders/component/OrderStepper";
import { OrderInvoice } from "@/module/orders/component/OrderInvoice";
import { CancelMyOrder } from "./CancelMyOrder";
import { RateDeliveryCard } from "./RateDeliveryCard";
import { totalCylinders } from "@/module/orders/util/partialOrder";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created",
  assigned: "Assigned to delivery agent",
  picked_up: "Picked up from warehouse",
  in_transit: "Out for delivery",
  delivered: "Delivered",
  partial_delivery: "Partially delivered",
  visit_failed: "Could not deliver",
  visit_again: "To be delivered again",
  completed_partial: "Order completed",
  completed_by_agent: "Order completed",
  cancelled: "Cancelled",
  problem_reported: "Problem with a cylinder reported",
  problem_rejected: "Cylinder report closed",
  cylinder_replaced: "Cylinder replaced",
  cylinder_refunded: "Faulty cylinder taken back for its price",
  location_saved: "Customer's place saved",
  payment_recorded: "Payment recorded",
  customer_verified: "You confirmed this delivery",
  admin_verified: "Order completed",
};

export function UserOrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading, error, refetch } = useUserOrderDetailApi(orderId);
  const activityQuery = useUserOrderActivityApi(orderId);
  const activity = activityQuery.data;
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const taxInvoice = useUserTaxInvoiceApi(orderId, order?.status === "completed");
  const verifyDelivery = useUserVerifyOrderApi();
  const isActiveDelivery = order ? ["pickedup", "in-transit", "partial-delivery"].includes(order.status) : false;
  const { data: tracking } = useUserOrderTrackingApi(orderId, {
    refetchInterval: isActiveDelivery ? 60_000 : undefined,
  });

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <LoadError error={error} notFound={t("Order not found.")} onRetry={refetch} />;

  return (
    <div className="space-y-4">
      <PageHeader
        back={{ href: "/user/orders", label: t("Back to my orders") }}
        title={`${t("Order")} #${order._id.slice(-6).toUpperCase()}`}
        help={TUTORIALS.user.track}
        description={formatDateTime(order.createdAt)}
        actions={
          <>
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </>
        }
      />

      <OrderStepper status={order.status} />

      {order.status === "delivered" && !order.customerVerifiedAt && (
        <section className="space-y-3 rounded-xl border border-warn/30 bg-warn-bg p-4">
          <div>
            <h2 className="text-lg font-bold">{t("Did you receive everything?")}</h2>
            <p className="text-sm">{t("Please confirm you received your cylinders so we can close out this order.")}</p>
          </div>
          <Button
            className="h-12 w-full text-base"
            disabled={verifyDelivery.isPending}
            onClick={() =>
              verifyDelivery.mutate(
                { orderId: order._id },
                { onSuccess: () => toast.success(t("Thanks for confirming!")) },
              )
            }
          >
            {t("Yes, I received it")}
          </Button>
        </section>
      )}

      {(order.status === "completed" || (order.status === "delivered" && order.customerVerifiedAt)) && (
        <RateDeliveryCard order={order} />
      )}

      {order.deliveryOtp && ["assigned", "pickedup", "in-transit", "partial-delivery"].includes(order.status) && (
        <section className="rounded-xl border bg-card p-4 text-center">
          <h2 className="font-semibold">{t("Delivery OTP")}</h2>
          <p className="mr-[-0.2em] font-heading text-4xl font-extrabold tracking-[0.2em]">{order.deliveryOtp}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Tell this to the agent only after you receive the cylinders.")}
          </p>
        </section>
      )}

      {order.status === "pending" && (
        <p className="rounded-lg bg-muted p-3 text-sm">{t("Waiting for an agent to be assigned.")}</p>
      )}

      {order.failedVisit && order.status === "pickedup" && (
        <section className="rounded-xl border border-warn/30 bg-warn-bg p-4 text-warn">
          <h2 className="font-semibold">{t("We came but could not deliver")}</h2>
          <p className="text-sm">
            {[t(FAILED_VISIT_LABEL[order.failedVisit.reason]), order.failedVisit.note, formatDateTime(order.failedVisit.at)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="mt-1 text-sm">
            {order.failedVisit.waiting ? t("Your agency will tell you what happens next.") : t("The agent will come again.")}
          </p>
        </section>
      )}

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
          {isActiveDelivery && tracking && (
            <DeliveryMapCard tracking={tracking} showMap={agencyConfig?.features.liveTracking ?? false} />
          )}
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

          <DeliveryPhotos orderId={order._id} status={order.status} />

          <Card>
            <CardHeader>
              <CardTitle>{t("Order status")}</CardTitle>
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

        <div className="space-y-6">
          <OrderInvoice
            order={order}
            agencyName={agencyConfig?.agency.name}
            tax={order.status === "completed" ? taxInvoice : undefined}
          />
        </div>
      </div>

      {agencyConfig && activity && (
        <MyProblemsCard
          order={order}
          reportUntil={reportUntil(activity, agencyConfig.businessConfig.problemReportDays ?? 7)}
        />
      )}
      {agencyConfig && <CancelMyOrder order={order} config={agencyConfig} />}
    </div>
  );
}

function reportUntil(activity: OrderEvent[], days: number): Date | null {
  const last = activity.filter((event) => ["delivered", "partial_delivery"].includes(event.type)).pop();
  return last ? new Date(new Date(last.createdAt).getTime() + days * 86_400_000) : null;
}

function DeliveryPhotos({ orderId, status }: { orderId: string; status: OrderStatus }) {
  return <DeliveryPhotosCard data={useUserOrderPhotosApi(orderId, status).data} />;
}
