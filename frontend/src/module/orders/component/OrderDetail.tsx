"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, KeyRound, MapPin, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import {
  useOrderDetailApi,
  useOrderActivityApi,
  useOrderTrackingApi,
  useVerifyAdminOrderApi,
  useAgentCashInHandApi,
} from "@/hooks/api/orders/useOrdersApi";
import { useLedgerStatementApi } from "@/hooks/api/ledger/useLedgerApi";
import { NavigateButton } from "@/components/NavigateButton";
import {
  formatCylinderMap,
  formatDateTime,
  formatMoney,
  formatRelativeTime,
  isPendingManagerAction,
  refField,
  refId,
  refName,
} from "@/utils/format";
import { OrderStatusBadge, PaymentStatusBadge } from "./StatusBadge";
import { AssignAgentDialog } from "./AssignAgentDialog";
import { CancelOrderDialog } from "./CancelOrderDialog";
import { CompletePartialDialog } from "./CompletePartialDialog";
import { ConfirmPickupDialog } from "./ConfirmPickupDialog";
import { ExtraLoadDialog } from "./ExtraLoadDialog";
import { ConfirmSlotDialog } from "./ConfirmSlotDialog";
import { OrderInvoice } from "./OrderInvoice";
import { CLOSED_SHORT_REASON_LABELS, canCancelOrder, canCompletePartial, totalCylinders } from "../util/partialOrder";
import type { GeoPoint } from "@/types";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created",
  assigned: "Assigned to delivery agent",
  reassigned: "Reassigned to a different agent",
  picked_up: "Picked up from warehouse",
  pickup_confirmed: "Truck pickup confirmed by manager",
  slot_confirmed: "Delivery slot confirmed",
  in_transit: "Out for delivery",
  delivered: "Delivered",
  partial_delivery: "Partially delivered",
  completed_partial: "Completed with fewer cylinders",
  extra_load_requested: "Extra cylinders requested",
  extra_load_approved: "Extra cylinders approved",
  extra_load_rejected: "Extra cylinders not approved",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
  customer_verified: "Customer confirmed delivery",
  admin_verified: "Verified by admin",
};

export function OrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading } = useOrderDetailApi(orderId);
  const { data: activity } = useOrderActivityApi(orderId);
  const isActiveDelivery = order ? ["pickedup", "in-transit", "partial-delivery"].includes(order.status) : false;
  const { data: tracking } = useOrderTrackingApi(orderId, {
    refetchInterval: isActiveDelivery ? 60_000 : undefined,
  });
  const verifyAdmin = useVerifyAdminOrderApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const agentId = order ? refId(order.deliveryAgent) : null;
  const consumerId = order ? refId(order.consumer) : null;
  const { data: cashInHand } = useAgentCashInHandApi(agentId ?? undefined);
  const { data: ledger } = useLedgerStatementApi(consumerId ?? undefined);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <p className="text-muted-foreground">{t("Order not found.")}</p>;

  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const overUdharLimit = hasUdhar && ledger?.udharLimit != null && ledger.currentBalance > ledger.udharLimit;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const pickupAlreadyConfirmed = activity?.some((e) => e.type === "pickup_confirmed") ?? false;
  const canConfirmPickup =
    hasManagingPro && !["pending", "assigned", "cancelled"].includes(order.status) && !pickupAlreadyConfirmed;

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
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
          {order.priority && order.priority !== "normal" && (
            <Badge variant={order.priority === "urgent" ? "destructive" : "outline"}>{t(order.priority)}</Badge>
          )}
          {order.delayFlaggedAt && <Badge variant="destructive">{t("Delayed")}</Badge>}
          {canCompletePartial(order) && <CompletePartialDialog order={order} />}
          {canCancelOrder(order) && <CancelOrderDialog order={order} />}
        </div>
      </div>

      {order.status === "assigned" && order.extraLoad?.status === "pending" && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <p>
            {t("The agent wants to load {{quantity}} extra with this order.", {
              quantity: formatCylinderMap(order.extraLoad.quantity),
            })}
          </p>
          <ExtraLoadDialog order={order} request={order.extraLoad} />
        </div>
      )}
      {order.restNotNeeded && canCompletePartial(order) && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          {t("The agent says the customer does not need the rest. Complete the order to bill only what was delivered.")}
        </p>
      )}
      {order.closedShort && (
        <div className="rounded-md border bg-muted/50 p-3 text-sm">
          <p className="font-medium">
            {t("Completed with {{delivered}} of {{ordered}} cylinders", {
              delivered: totalCylinders(order.originQuantity),
              ordered: totalCylinders(order.closedShort.orderedQuantity),
            })}
          </p>
          <p className="text-muted-foreground">
            {t(CLOSED_SHORT_REASON_LABELS[order.closedShort.reason])} · {t("Bill before")}{" "}
            {formatMoney(order.closedShort.orderedTotal)}
            {order.closedShort.note ? ` · ${order.closedShort.note}` : ""}
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t("Order details")}</CardTitle>
              <NavigateButton destination={refField<GeoPoint>(order.consumer, "location")} />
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
                    {order.status === "assigned" && (
                      <div className="mt-1.5">
                        <AssignAgentDialog orderId={order._id} currentAgentId={agentId} />
                      </div>
                    )}
                  </>
                ) : order.status === "pending" ? (
                  <AssignAgentDialog orderId={order._id} />
                ) : (
                  <p className="text-sm text-muted-foreground">{t("Not assigned")}</p>
                )}
              </div>
              {(order.expectedDeliveryBy || order.promisedDeliveryBy) && (
                <div>
                  <p className="text-xs text-muted-foreground">{t("Expected delivery by")}</p>
                  <p className="font-medium">
                    {formatDateTime((order.expectedDeliveryBy ?? order.promisedDeliveryBy) as string)}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">{t("Cylinders ordered")}</p>
                <p className="font-medium">
                  {formatCylinderMap(order.closedShort?.orderedQuantity ?? order.originQuantity)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Cylinders remaining to deliver")}</p>
                <p className="font-medium">{formatCylinderMap(order.quantity)}</p>
              </div>
              {order.extraLoad?.status === "loaded" && (
                <div>
                  <p className="text-xs text-muted-foreground">{t("Extra loaded on the truck (not billed)")}</p>
                  <p className="font-medium">{formatCylinderMap(order.extraLoad.quantity)}</p>
                </div>
              )}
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
          {order.requestedSlot && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarClock className="h-4 w-4" /> {t("Delivery Slot")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">{t("Requested by customer")}</p>
                  <p className="font-medium">
                    {formatDateTime(order.requestedSlot.windowStart)} – {formatDateTime(order.requestedSlot.windowEnd)}
                  </p>
                </div>
                {order.slotConfirmedAt ? (
                  <div>
                    <Badge variant="default">
                      {order.expectedDeliveryBy && order.expectedDeliveryBy !== order.requestedSlot.windowEnd
                        ? t("Adjusted")
                        : t("Confirmed")}
                    </Badge>
                    {order.expectedDeliveryBy && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("Deliver by")} {formatDateTime(order.expectedDeliveryBy)}
                      </p>
                    )}
                  </div>
                ) : (
                  <ConfirmSlotDialog orderId={order._id} requestedSlot={order.requestedSlot} />
                )}
              </CardContent>
            </Card>
          )}

          {canConfirmPickup && (
            <ConfirmPickupDialog orderId={order._id} originQuantity={order.originQuantity} />
          )}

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
                  {t("Share this with the delivery agent only when they're at the door.")}
                </p>
              </CardContent>
            </Card>
          )}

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

          {(order.status === "delivered" || order.status === "completed") && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4" /> {t("Verification")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{t("Customer confirmed receipt")}</span>
                  <Badge variant={order.customerVerifiedAt ? "default" : "secondary"}>
                    {order.customerVerifiedAt ? t("Confirmed") : t("Not yet")}
                  </Badge>
                </div>
                {order.pendingRepaymentAmount > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Overpayment awaiting reconciliation")}</span>
                    <span className="font-medium">{formatMoney(order.pendingRepaymentAmount)}</span>
                  </div>
                )}
                {agentId && cashInHand && cashInHand.cashInHand > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Agent's unreconciled cash")}</span>
                    <span className="font-medium">{formatMoney(cashInHand.cashInHand)}</span>
                  </div>
                )}
                {overUdharLimit && (
                  <p className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">
                    {t("This customer is over their udhar limit — raise their limit or record a repayment before completing.")}{" "}
                    {consumerId && (
                      <Link href={`/admin/customers/${consumerId}`} className="underline">
                        {t("View customer")}
                      </Link>
                    )}
                  </p>
                )}
                {order.status === "completed" ? (
                  <p className="text-sm font-medium text-green-600 dark:text-green-500">
                    {t("This order is fully completed.")}
                  </p>
                ) : (
                  <Button
                    className="w-full"
                    disabled={verifyAdmin.isPending}
                    onClick={() =>
                      verifyAdmin.mutate(
                        { orderId: order._id },
                        {
                          onSuccess: (result) =>
                            isPendingManagerAction(result)
                              ? toast.info(t("Submitted for admin approval."))
                              : toast.success(t("Order verified and completed.")),
                        },
                      )
                    }
                  >
                    {t("Verify & Complete Order")}
                  </Button>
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
