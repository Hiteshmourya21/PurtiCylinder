"use client";

import Link from "next/link";
import { toast } from "sonner";
import { ClipboardList, ShieldCheck, AlertTriangle, Lightbulb, X, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useOrdersListApi, useVerifyAdminOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { useLowStockApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useInsightActionsApi, useUpdateInsightActionApi } from "@/hooks/api/intelligence/useIntelligenceApi";
import { formatCylinderMap, formatMoney, refName } from "@/utils/format";
import { insightDrillDownUrl } from "@/utils/insightLinks";
import { AssignAgentDialog } from "@/module/orders/component/AssignAgentDialog";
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
  const { data: lowStock, isLoading: isLowStockLoading } = useLowStockApi();
  const verifyAdmin = useVerifyAdminOrderApi();

  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasIntelligencePro = agencyConfig?.features.intelligencePro ?? false;
  const { data: openInsights, isLoading: isInsightsLoading } = useInsightActionsApi("open");
  const updateInsight = useUpdateInsightActionApi();

  const needsAssignment = pendingOrders?.data ?? [];
  const needsVerification = deliveredOrders?.data ?? [];
  const lowStockItems = lowStock ?? [];
  const insights = hasIntelligencePro ? (openInsights?.data ?? []) : [];
  const totalActions = needsAssignment.length + needsVerification.length + lowStockItems.length + insights.length;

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

      <div className={hasIntelligencePro ? "grid gap-6 lg:grid-cols-4" : "grid gap-6 lg:grid-cols-3"}>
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
            {isDeliveredLoading ? (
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
                    <p className="text-xs text-muted-foreground">{formatMoney(order.totalAmount)}</p>
                  </div>
                  <Button
                    size="sm"
                    disabled={verifyAdmin.isPending}
                    onClick={() =>
                      verifyAdmin.mutate(
                        { orderId: order._id },
                        { onSuccess: () => toast.success(t("Order completed.")) },
                      )
                    }
                  >
                    {t("Verify")}
                  </Button>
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
      </div>
    </div>
  );
}
