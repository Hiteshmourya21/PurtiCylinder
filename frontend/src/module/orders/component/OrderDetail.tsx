"use client";

import Link from "next/link";
import { DeliveryPhotosCard } from "@/components/DeliveryPhotosCard";
import { useOrderPhotosApi } from "@/hooks/api/orders/useDeliveryPhotosApi";
import { CalendarClock, KeyRound, ShieldCheck } from "lucide-react";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import {
  useIssueTaxInvoiceApi,
  useTaxInvoiceApi,
  useOrderDetailApi,
  useOrderActivityApi,
  useOrderTrackingApi,
  useAgentCashInHandApi,
} from "@/hooks/api/orders/useOrdersApi";
import { useAppSelector } from "@/redux/hooks";
import { useLedgerStatementApi } from "@/hooks/api/ledger/useLedgerApi";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { Stars } from "@/components/Stars";
import { NavigateButton } from "@/components/NavigateButton";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { orderMessage } from "@/utils/whatsapp";
import {
  formatCylinderMap,
  formatDateTime,
  formatMoney,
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
import { DeliveryMapCard } from "./DeliveryMapCard";
import { FAILED_VISIT_LABEL } from "@/constant/failedVisit";
import { OrderStepper } from "./OrderStepper";
import { OrderProblemsCard } from "@/module/cylinderProblems/component/OrderProblemsCard";
import { RejectCompletionButton } from "./RejectCompletionButton";
import { VisitAgainButton } from "./VisitAgainButton";
import { VerifyOrderButton } from "./VerifyOrderButton";
import { OrderInvoice } from "./OrderInvoice";
import { CLOSED_SHORT_REASON_LABELS, canCancelOrder, canCompletePartial, canReassign, isLoadedOrder, totalCylinders } from "../util/partialOrder";
import type { GeoPoint, Order, OrderStatus } from "@/types";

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
  completed_by_agent: "Completed by the agent",
  completion_requested: "Agent asked to complete the order",
  completion_rejected: "Not completed yet",
  extra_load_requested: "Extra cylinders requested",
  extra_load_approved: "Extra cylinders approved",
  extra_load_rejected: "Extra cylinders not approved",
  loaded_more: "More cylinders loaded",
  visit_failed: "Could not deliver",
  visit_again: "To be delivered again",
  problem_reported: "Problem with a cylinder reported",
  problem_rejected: "Cylinder report closed",
  cylinder_replaced: "Cylinder replaced",
  cylinder_refunded: "Faulty cylinder taken back for its price",
  location_saved: "Customer's place saved",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
  customer_verified: "Customer confirmed delivery",
  admin_verified: "Verified by admin",
};

export function OrderDetail({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data: order, isLoading, error, refetch } = useOrderDetailApi(orderId);
  const activityQuery = useOrderActivityApi(orderId);
  const activity = activityQuery.data;
  const isActiveDelivery = order ? ["pickedup", "in-transit", "partial-delivery"].includes(order.status) : false;
  const { data: tracking } = useOrderTrackingApi(orderId, {
    refetchInterval: isActiveDelivery ? 60_000 : undefined,
  });
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const agentId = order ? refId(order.deliveryAgent) : null;
  const consumerId = order ? refId(order.consumer) : null;
  const { data: cashInHand } = useAgentCashInHandApi(agentId ?? undefined);
  const isOwner = useAppSelector((state) => state.adminUser.user?.role === "admin");
  const taxInvoice = useTaxInvoiceApi(orderId, order?.status === "completed");
  const issueTaxInvoice = useIssueTaxInvoiceApi();
  const { data: ledger } = useLedgerStatementApi(consumerId ?? undefined);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!order) return <LoadError error={error} notFound={t("Order not found.")} onRetry={refetch} />;

  const isAskedToComplete = order.completionRequest?.status === "pending" && !!order.deliveryAgent;
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const overUdharLimit = hasUdhar && ledger?.udharLimit != null && ledger.currentBalance > ledger.udharLimit;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const pickupAlreadyConfirmed = activity?.some((e) => e.type === "pickup_confirmed") ?? false;
  const canConfirmPickup =
    hasManagingPro && !["pending", "assigned", "cancelled"].includes(order.status) && !pickupAlreadyConfirmed;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/admin/orders", label: t("Back to orders") }}
        title={`${t("Order")} #${order._id.slice(-6).toUpperCase()}`}
        description={`${refName(order.consumer)} · ${formatDateTime(order.createdAt)}`}
        actions={
          <>
            <OrderStatusBadge status={order.status} />
            <PaymentStatusBadge status={order.paymentStatus} />
            {order.priority && order.priority !== "normal" && (
              <Badge variant={order.priority === "urgent" ? "destructive" : "warning"}>{t(order.priority)}</Badge>
            )}
            {order.delayFlaggedAt && <Badge variant="destructive">{t("Delayed")}</Badge>}
            {canCompletePartial(order) && !isAskedToComplete && <CompletePartialDialog order={order} />}
            {canCancelOrder(order) && <CancelOrderDialog order={order} />}
          </>
        }
      />

      <OrderStepper status={order.status} />

      {order.status === "assigned" && order.extraLoad?.status === "pending" && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-warn/30 bg-warn-bg text-warn p-3 text-sm">
          <p>
            {t("The agent wants to load {{quantity}} extra with this order.", {
              quantity: formatCylinderMap(order.extraLoad.quantity),
            })}
          </p>
          <ExtraLoadDialog order={order} request={order.extraLoad} />
        </div>
      )}
      {order.status === "pickedup" && order.failedVisit?.waiting && (
        <div className="space-y-2 rounded-md border border-warn/30 bg-warn-bg p-3 text-sm text-warn">
          <p className="font-medium">
            {t("Could not deliver")}: {t(FAILED_VISIT_LABEL[order.failedVisit.reason])}
          </p>
          <p>
            {[
              order.failedVisit.note,
              t("Try {{count}}", { count: order.failedVisit.count }),
              formatDateTime(order.failedVisit.at),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="flex flex-wrap gap-2">
            <VisitAgainButton orderId={order._id} />
            <AssignAgentDialog orderId={order._id} currentAgentId={agentId} isLoaded />
          </div>
        </div>
      )}
      {isAskedToComplete && (
        <div className="space-y-2 rounded-md border border-warn/30 bg-warn-bg p-3 text-sm text-warn">
          <p>
            {t("{{agent}} asks to complete this order.", { agent: refName(order.deliveryAgent!) })}
            {order.completionRequest?.reason && ` ${t(CLOSED_SHORT_REASON_LABELS[order.completionRequest.reason])}.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {order.status === "delivered" ? (
              <VerifyOrderButton order={order} size="sm" label="Check and complete" />
            ) : (
              <CompletePartialDialog order={order} />
            )}
            <RejectCompletionButton orderId={order._id} />
          </div>
        </div>
      )}
      {order.restNotNeeded && !isAskedToComplete && canCompletePartial(order) && (
        <p className="rounded-md border border-warn/30 bg-warn-bg text-warn p-3 text-sm">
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
          {isActiveDelivery && tracking && (
            <DeliveryMapCard tracking={tracking} showMap={agencyConfig?.features.liveTracking ?? false} />
          )}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t("Order details")}</CardTitle>
              <div className="flex gap-2">
                {agencyConfig && (
                  <WhatsAppButton
                    size="sm"
                    phone={refField<string>(order.consumer, "phone")}
                    message={orderMessage(t, order, agencyConfig.agency.name)}
                  />
                )}
                <NavigateButton destination={refField<GeoPoint>(order.consumer, "location")} />
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">{t("Customer")}</p>
                <ProfileLink href={`/admin/customers/${consumerId}`} person={order.consumer} />
                <p className="text-sm text-muted-foreground">
                  {typeof order.consumer !== "string" ? order.consumer.phone : ""}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("Delivery agent")}</p>
                {order.deliveryAgent ? (
                  <>
                    <ProfileLink href={`/admin/delivery-agents/${agentId}`} person={order.deliveryAgent} />
                    <p className="text-sm text-muted-foreground">
                      {typeof order.deliveryAgent !== "string" ? order.deliveryAgent.phone : ""}
                    </p>
                    {canReassign(order) && (
                      <div className="mt-1.5">
                        <AssignAgentDialog orderId={order._id} currentAgentId={agentId} isLoaded={isLoadedOrder(order)} />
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

          <DeliveryPhotos orderId={order._id} status={order.status} />
          <OrderProblemsCard order={order} />

          <Card>
            <CardHeader>
              <CardTitle>{t("Activity timeline")}</CardTitle>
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

          {order.rating && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("Customer rating")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Stars value={order.rating.stars} className="h-5 w-5" />
                {order.rating.note && <p className="break-words">{order.rating.note}</p>}
              </CardContent>
            </Card>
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
                {!!order.customerAdvance && order.status !== "completed" && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Paid ahead by the customer")}</span>
                    <span className="font-medium text-good">{formatMoney(order.customerAdvance)}</span>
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
                  <p className="text-sm font-medium text-good">
                    {t("This order is fully completed.")}
                  </p>
                ) : (
                  <VerifyOrderButton order={order} label="Verify & Complete Order" className="w-full" />
                )}
              </CardContent>
            </Card>
          )}

          <OrderInvoice
            order={order}
            agencyName={agencyConfig?.agency.name}
            tax={order.status === "completed" ? taxInvoice : undefined}
            onIssue={isOwner ? () => issueTaxInvoice.mutate({ orderId: order._id }) : undefined}
            issuing={issueTaxInvoice.isPending}
          />
        </div>
      </div>
    </div>
  );
}

function ProfileLink({ href, person }: { href: string; person: Order["consumer"] }) {
  return (
    <Link href={href} className="-my-1 inline-block py-1 font-medium text-link hover:underline">
      {refName(person)}
    </Link>
  );
}

function DeliveryPhotos({ orderId, status }: { orderId: string; status: OrderStatus }) {
  return <DeliveryPhotosCard data={useOrderPhotosApi(orderId, status).data} />;
}
