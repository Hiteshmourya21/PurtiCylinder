"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ClipboardList, ShieldCheck, AlertTriangle, Lightbulb, X, CheckCircle2, UserCog, CalendarClock, PackagePlus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAppSelector } from "@/redux/hooks";
import { useOrdersListApi, useVerifyAdminOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { useLowStockApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useInsightActionsApi, useUpdateInsightActionApi } from "@/hooks/api/intelligence/useIntelligenceApi";
import {
  useApproveManagerActionApi,
  useMyManagerActionsApi,
  usePendingManagerActionsApi,
  useRejectManagerActionApi,
} from "@/hooks/api/managerActions/useManagerActionsApi";
import { MANAGER_PERMISSION_LABELS } from "@/module/users/constant/managerPermissions";
import { formatCylinderMap, formatDateTime, formatMoney, isPendingManagerAction, refName } from "@/utils/format";
import { insightDrillDownUrl } from "@/utils/insightLinks";
import { AssignAgentDialog } from "@/module/orders/component/AssignAgentDialog";
import { CompletePartialDialog } from "@/module/orders/component/CompletePartialDialog";
import { ExtraLoadDialog } from "@/module/orders/component/ExtraLoadDialog";
import { ConfirmSlotDialog } from "@/module/orders/component/ConfirmSlotDialog";
import { RestockDialog } from "./RestockDialog";

// "Every actionable item in one place" — an ops queue rather than a
// dashboard: three lists (assign, verify, restock), each with the action
// done inline so an admin can clear the whole queue without leaving the
// page. Reuses existing endpoints/dialogs throughout; the only new backend
// surface this needed was already built for the Orders/Warehouses pages.
export function ActionCenter() {
  const { t } = useTranslation();
  const { data: pendingOrders, isLoading: isPendingLoading } = useOrdersListApi({ status: "pending", limit: 50 });
  const { data: deliveredOrders, isLoading: isDeliveredLoading } = useOrdersListApi({
    status: "delivered",
    limit: 50,
  });
  const { data: restNotNeededOrders, isLoading: isRestLoading } = useOrdersListApi({
    restNotNeeded: true,
    limit: 50,
  });
  const { data: lowStock, isLoading: isLowStockLoading } = useLowStockApi();
  const verifyAdmin = useVerifyAdminOrderApi();

  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasIntelligencePro = agencyConfig?.features.intelligencePro ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const { data: unconfirmedSlotOrders, isLoading: isSlotsLoading } = useOrdersListApi({
    needsSlotConfirmation: true,
    limit: 50,
  });
  // Asked for even when the setting was just switched off, so a request that
  // was already waiting can still be answered.
  const { data: extraLoadOrders } = useOrdersListApi({ extraLoadPending: true, limit: 50 });
  const { data: openInsights, isLoading: isInsightsLoading } = useInsightActionsApi("open");
  const updateInsight = useUpdateInsightActionApi();

  const user = useAppSelector((state) => state.adminUser.user);
  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "manager";
  const showManagerApprovals = isAdmin && hasManagingPro;
  const showMyRequests = isManager && hasManagingPro;
  const { data: pendingManagerActions, isLoading: isManagerActionsLoading } = usePendingManagerActionsApi({
    enabled: showManagerApprovals,
  });
  const { data: myManagerActions, isLoading: isMyActionsLoading } = useMyManagerActionsApi({
    enabled: showMyRequests,
  });
  const approveAction = useApproveManagerActionApi();
  const rejectAction = useRejectManagerActionApi();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const needsAssignment = pendingOrders?.data ?? [];
  const needsVerification = [...(restNotNeededOrders?.data ?? []), ...(deliveredOrders?.data ?? [])];
  const lowStockItems = lowStock ?? [];
  const insights = hasIntelligencePro ? (openInsights?.data ?? []) : [];
  const managerApprovals = showManagerApprovals ? (pendingManagerActions?.data ?? []) : [];
  const myPendingRequests = showMyRequests
    ? (myManagerActions?.data ?? []).filter((a) => a.status === "pending")
    : [];
  const unconfirmedSlots = hasDeliveryPro ? (unconfirmedSlotOrders?.data ?? []) : [];
  const extraLoadRequests = extraLoadOrders?.data ?? [];
  const totalActions =
    extraLoadRequests.length +
    needsAssignment.length +
    needsVerification.length +
    lowStockItems.length +
    insights.length +
    managerApprovals.length +
    unconfirmedSlots.length;

  const extraCardCount = [hasIntelligencePro, showManagerApprovals, showMyRequests, hasDeliveryPro].filter(
    Boolean,
  ).length;
  const gridClass =
    extraCardCount === 0
      ? "grid gap-6 lg:grid-cols-3"
      : extraCardCount === 1
        ? "grid gap-6 lg:grid-cols-4"
        : "grid gap-6 lg:grid-cols-3 xl:grid-cols-5";

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Action Center")}
        description={t("Everything that needs your attention right now, in one place.")}
        actions={
          <Badge
            variant={totalActions > 0 ? "destructive" : "outline"}
            className={totalActions > 0 ? "animate-pulse text-sm" : "text-sm"}
          >
            {t("{{count}} pending", { count: totalActions })}
          </Badge>
        }
      />

      {extraLoadRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PackagePlus className="h-4 w-4" />
              {t("Extra Cylinder Requests")}
              <Badge variant="secondary">{extraLoadRequests.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 lg:grid-cols-2">
            {extraLoadRequests.map(
              (order) =>
                order.extraLoad && (
                  <div
                    key={order._id}
                    className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm"
                  >
                    <div className="min-w-0">
                      <Link href={`/admin/orders/${order._id}`} className="font-medium hover:underline">
                        {order.deliveryAgent ? refName(order.deliveryAgent) : t("Delivery agent")}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {t("{{quantity}} extra", { quantity: formatCylinderMap(order.extraLoad.quantity) })} ·{" "}
                        {refName(order.consumer)}
                      </p>
                    </div>
                    <ExtraLoadDialog order={order} request={order.extraLoad} />
                  </div>
                ),
            )}
          </CardContent>
        </Card>
      )}

      <div className={gridClass}>
        <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4" />
              {t("Needs Assignment")}
              {needsAssignment.length > 0 && <Badge variant="secondary">{needsAssignment.length}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isPendingLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : needsAssignment.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("No orders waiting for assignment.")}</p>
            ) : (
              needsAssignment.map((order) => (
                <div key={order._id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                  <div className="min-w-0">
                    <Link href={`/admin/orders/${order._id}`} className="font-medium hover:underline">
                      {refName(order.consumer)}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatCylinderMap(order.originQuantity)}
                    </p>
                  </div>
                  <AssignAgentDialog orderId={order._id} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:75ms] [animation-fill-mode:backwards]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4" />
              {t("Needs Verification")}
              {needsVerification.length > 0 && <Badge variant="secondary">{needsVerification.length}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isDeliveredLoading || isRestLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : needsVerification.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("No orders waiting for verification.")}</p>
            ) : (
              needsVerification.map((order) => (
                <div key={order._id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                  <div className="min-w-0">
                    <Link href={`/admin/orders/${order._id}`} className="font-medium hover:underline">
                      {refName(order.consumer)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {order.status === "partial-delivery"
                        ? t("Customer does not need the rest")
                        : formatMoney(order.totalAmount)}
                    </p>
                  </div>
                  {order.status === "partial-delivery" ? (
                    <CompletePartialDialog order={order} />
                  ) : (
                    <Button
                      size="sm"
                      disabled={verifyAdmin.isPending}
                      onClick={() =>
                        verifyAdmin.mutate(
                          { orderId: order._id },
                          {
                            onSuccess: (result) =>
                              isPendingManagerAction(result)
                                ? toast.info(t("Submitted for admin approval."))
                                : toast.success(t("Order completed.")),
                          },
                        )
                      }
                    >
                      {t("Verify")}
                    </Button>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:150ms] [animation-fill-mode:backwards]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4" />
              {t("Low Stock")}
              {lowStockItems.length > 0 && <Badge variant="destructive">{lowStockItems.length}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLowStockLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : lowStockItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("Stock levels look healthy.")}</p>
            ) : (
              lowStockItems.map((item) => (
                <div
                  key={item.cylinderType}
                  className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{item.cylinderType}kg</p>
                    <p className="text-xs text-muted-foreground">
                      {item.filledStock} / {item.threshold}
                    </p>
                  </div>
                  <RestockDialog cylinderType={item.cylinderType} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {hasDeliveryPro && (
          <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:225ms] [animation-fill-mode:backwards]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4" />
                {t("Needs Slot Confirmation")}
                {unconfirmedSlots.length > 0 && <Badge variant="secondary">{unconfirmedSlots.length}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isSlotsLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : unconfirmedSlots.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No proposed delivery windows waiting.")}</p>
              ) : (
                unconfirmedSlots.map((order) =>
                  order.requestedSlot ? (
                    <div key={order._id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                      <div className="min-w-0">
                        <Link href={`/admin/orders/${order._id}`} className="font-medium hover:underline">
                          {refName(order.consumer)}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDateTime(order.requestedSlot.windowStart)} – {formatDateTime(order.requestedSlot.windowEnd)}
                        </p>
                      </div>
                      <ConfirmSlotDialog orderId={order._id} requestedSlot={order.requestedSlot} />
                    </div>
                  ) : null,
                )
              )}
            </CardContent>
          </Card>
        )}

        {hasIntelligencePro && (
          <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:225ms] [animation-fill-mode:backwards]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lightbulb className="h-4 w-4" />
                {t("Insights")}
                {insights.length > 0 && <Badge variant="secondary">{insights.length}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isInsightsLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : insights.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No open insights right now.")}</p>
              ) : (
                insights.map((insight) => {
                  const link = insightDrillDownUrl(insight.relatedEntityType, insight.relatedEntityId);
                  return (
                    <div key={insight._id} className="space-y-2 rounded-md border p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0">{t(insight.message)}</p>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge variant="secondary" className="text-[10px] uppercase">
                            {t(insight.category)}
                          </Badge>
                          <Badge variant={insight.severity === "critical" ? "destructive" : "outline"}>
                            {t(insight.severity)}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {link ? (
                          <Link href={link} className="text-xs text-primary hover:underline">
                            {t("View")}
                          </Link>
                        ) : (
                          <span />
                        )}
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            disabled={updateInsight.isPending}
                            onClick={() => updateInsight.mutate({ id: insight._id, status: "actioned" })}
                            aria-label={t("Mark actioned")}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            disabled={updateInsight.isPending}
                            onClick={() => updateInsight.mutate({ id: insight._id, status: "dismissed" })}
                            aria-label={t("Dismiss")}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        )}

        {showManagerApprovals && (
          <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:300ms] [animation-fill-mode:backwards]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCog className="h-4 w-4" />
                {t("Manager Approvals")}
                {managerApprovals.length > 0 && <Badge variant="secondary">{managerApprovals.length}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isManagerActionsLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : managerApprovals.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No manager requests waiting for approval.")}</p>
              ) : (
                managerApprovals.map((action) => (
                  <div key={action._id} className="space-y-2 rounded-md border p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0">{t(action.summary)}</p>
                      <Badge variant="secondary" className="shrink-0 text-[10px] uppercase">
                        {t(MANAGER_PERMISSION_LABELS[action.permission]?.label ?? action.permission)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t("Requested by")} {action.managerName}
                    </p>
                    {rejectingId === action._id ? (
                      <div className="space-y-2">
                        <Textarea
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder={t("Reason (optional)")}
                          className="min-h-16 text-sm"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectReason("");
                            }}
                          >
                            {t("Cancel")}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={rejectAction.isPending}
                            onClick={() =>
                              rejectAction.mutate(
                                { id: action._id, reason: rejectReason || undefined },
                                {
                                  onSuccess: () => {
                                    toast.success(t("Request rejected."));
                                    setRejectingId(null);
                                    setRejectReason("");
                                  },
                                },
                              )
                            }
                          >
                            {t("Confirm reject")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setRejectingId(action._id)}>
                          {t("Reject")}
                        </Button>
                        <Button
                          size="sm"
                          disabled={approveAction.isPending}
                          onClick={() =>
                            approveAction.mutate(
                              { id: action._id },
                              { onSuccess: () => toast.success(t("Approved.")) },
                            )
                          }
                        >
                          {t("Approve")}
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}

        {showMyRequests && (
          <Card className="animate-in fade-in slide-in-from-bottom-2 duration-500 [animation-delay:300ms] [animation-fill-mode:backwards]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCog className="h-4 w-4" />
                {t("My Requests Awaiting Approval")}
                {myPendingRequests.length > 0 && <Badge variant="secondary">{myPendingRequests.length}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isMyActionsLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : myPendingRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("Nothing waiting on admin approval right now.")}</p>
              ) : (
                myPendingRequests.map((action) => (
                  <div key={action._id} className="rounded-md border p-3 text-sm">
                    <p>{t(action.summary)}</p>
                    <p className="text-xs text-muted-foreground">{t("Waiting for admin sign-off")}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
