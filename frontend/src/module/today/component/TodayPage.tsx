"use client";

import { Fragment, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookOpenCheck, CheckCircle2, CircleCheck, Flame, IndianRupee, Truck, Wallet, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/EmptyState";
import { KpiCard } from "@/components/KpiCard";
import { TUTORIALS } from "@/constant/tutorials";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAppSelector } from "@/redux/hooks";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useDayCloseApi } from "@/hooks/api/dayClose/useDayCloseApi";
import { useDashboardApi } from "@/hooks/api/dashboard/useDashboardApi";
import { useInsightActionsApi, useUpdateInsightActionApi } from "@/hooks/api/intelligence/useIntelligenceApi";
import { useMyManagerActionsApi, usePendingManagerActionsApi } from "@/hooks/api/managerActions/useManagerActionsApi";
import { useOrdersListApi } from "@/hooks/api/orders/useOrdersApi";
import { useOfficePickupRequestsApi } from "@/hooks/api/pickupRequests/usePickupRequestsApi";
import { useLowStockApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { AssignAgentDialog } from "@/module/orders/component/AssignAgentDialog";
import { PROBLEM_LABEL } from "@/constant/cylinderProblem";
import { useCylinderProblemsApi } from "@/hooks/api/cylinderProblems/useCylinderProblemsApi";
import { ProblemDecision } from "@/module/cylinderProblems/component/ProblemDecision";
import { FAILED_VISIT_LABEL } from "@/constant/failedVisit";
import { VisitAgainButton } from "@/module/orders/component/VisitAgainButton";
import { CompletePartialDialog } from "@/module/orders/component/CompletePartialDialog";
import { ConfirmSlotDialog } from "@/module/orders/component/ConfirmSlotDialog";
import { ExtraLoadDialog } from "@/module/orders/component/ExtraLoadDialog";
import { RejectCompletionButton } from "@/module/orders/component/RejectCompletionButton";
import { VerifyOrderButton } from "@/module/orders/component/VerifyOrderButton";
import { deliveredSoFar, totalCylinders } from "@/module/orders/util/partialOrder";
import { SetupCard } from "@/module/setup/component/SetupCard";
import { insightDrillDownUrl } from "@/utils/insightLinks";
import { formatCylinderMap, formatDateTime, formatMoney, refId, refName } from "@/utils/format";
import type { Order } from "@/types";
import { ManagerApprovalRow } from "./ManagerApprovalRow";
import { NewMenu } from "./NewMenu";
import { PickupApprovalRow } from "./PickupApprovalRow";
import { QueueRow } from "./QueueRow";
import { RefillDueCard } from "./RefillDueCard";
import { RestockDialog } from "./RestockDialog";
import { UdharRemindersCard } from "./UdharRemindersCard";

const TAB_LABELS = {
  approvals: "Approvals",
  cash: "Cash to collect",
  assign: "To assign",
  check: "To check",
  slots: "Delivery times",
  stock: "Low stock",
  insights: "Insights",
  mine: "My requests",
};
type QueueKey = keyof typeof TAB_LABELS;

const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2 };
const byUrgency = (a: Order, b: Order) =>
  (a.priority ? PRIORITY_RANK[a.priority] : 2) - (b.priority ? PRIORITY_RANK[b.priority] : 2) ||
  a.createdAt.localeCompare(b.createdAt);

const orderHref = (order: Order) => `/admin/orders/${order._id}`;
const isAskedToComplete = (order: Order) => order.completionRequest?.status === "pending" && !!order.deliveryAgent;
const orderTitle = (order: Order) => `#${order._id.slice(-6).toUpperCase()} · ${refName(order.consumer)}`;

// Everything waiting for the owner or manager in one list, most urgent first,
// each with its action beside it.
export function TodayPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<QueueKey | "all">("all");
  const user = useAppSelector((state) => state.adminUser.user);
  const isAdmin = user?.role === "admin";

  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasIntelligencePro = agencyConfig?.features.intelligencePro ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  // Analytics are for the owner only; the backend refuses a manager.
  const { data: dashboard } = useDashboardApi(undefined, { enabled: isAdmin });
  const { data: dayClose } = useDayCloseApi({ enabled: isAdmin });
  const pending = useOrdersListApi({ status: "pending", limit: 50 });
  const delivered = useOrdersListApi({ status: "delivered", limit: 50 });
  const restNotNeeded = useOrdersListApi({ restNotNeeded: true, limit: 50 });
  const failedVisits = useOrdersListApi({ visitFailed: true, limit: 50 });
  const problems = useCylinderProblemsApi({ status: "reported" });
  const unconfirmedSlots = useOrdersListApi({ needsSlotConfirmation: true, limit: 50 });
  // Asked for even when the setting was just switched off, so a request that
  // was already waiting can still be answered.
  const extraLoads = useOrdersListApi({ extraLoadPending: true, limit: 50 });
  const pickups = useOfficePickupRequestsApi();
  const lowStock = useLowStockApi();
  const insights = useInsightActionsApi("open");
  const updateInsight = useUpdateInsightActionApi();
  const approvals = usePendingManagerActionsApi({ enabled: isAdmin && hasManagingPro });
  const myRequests = useMyManagerActionsApi({ enabled: !isAdmin && hasManagingPro });

  const sources = [pending, delivered, restNotNeeded, extraLoads, pickups, failedVisits, problems, lowStock];
  const isLoading = sources.some((query) => query.isLoading);
  const hasError = sources.some((query) => query.isError);

  const queue: { key: QueueKey; id: string; row: ReactNode }[] = [];
  const add = (key: QueueKey, id: string, row: ReactNode) => queue.push({ key, id, row });

  if (isAdmin && hasManagingPro) {
    approvals.data?.data.forEach((action) => add("approvals", action._id, <ManagerApprovalRow action={action} />));
  }
  extraLoads.data?.data.forEach((order) => {
    if (!order.extraLoad) return;
    add(
      "approvals",
      `extra-${order._id}`,
      <QueueRow
        highlight
        title={t("{{agent}} wants extra cylinders", {
          agent: order.deliveryAgent ? refName(order.deliveryAgent) : t("Delivery agent"),
        })}
        href={orderHref(order)}
        detail={`${t("{{quantity}} extra", { quantity: formatCylinderMap(order.extraLoad.quantity) })} · ${orderTitle(order)}`}
        actions={<ExtraLoadDialog order={order} request={order.extraLoad} />}
      />,
    );
  });
  pickups.data?.data.forEach((request) =>
    add("approvals", request._id, <PickupApprovalRow request={request} />),
  );
  dayClose?.agents.forEach(({ agent, waiting }) => {
    if (!waiting) return;
    add(
      "cash",
      waiting._id,
      <QueueRow
        highlight
        title={t("{{agent}} is handing over cash", { agent: agent.name })}
        href="/admin/day-close"
        detail={t("Sent {{amount}}", { amount: formatMoney(waiting.declaredCash ?? 0) })}
        actions={
          <Button asChild size="sm">
            <Link href="/admin/day-close">{t("Collect cash")}</Link>
          </Button>
        }
      />,
    );
  });
  [...(pending.data?.data ?? [])].sort(byUrgency).forEach((order) =>
    add(
      "assign",
      order._id,
      <QueueRow
        title={orderTitle(order)}
        href={orderHref(order)}
        highlight={order.priority === "urgent"}
        badge={
          order.priority &&
          order.priority !== "normal" && (
            <Badge variant={order.priority === "urgent" ? "destructive" : "warning"}>{t(order.priority)}</Badge>
          )
        }
        detail={[formatCylinderMap(order.originQuantity), order.area, formatMoney(order.totalAmount)]
          .filter(Boolean)
          .join(" · ")}
        actions={<AssignAgentDialog orderId={order._id} />}
      />,
    ),
  );
  problems.data?.data.forEach((problem) =>
    add(
      "check",
      `problem-${problem._id}`,
      <QueueRow
        highlight
        title={`#${problem.order.slice(-6).toUpperCase()} · ${refName(problem.customer)}`}
        href={`/admin/orders/${problem.order}`}
        detail={[
          t(PROBLEM_LABEL[problem.problem]),
          `${problem.quantity} × ${problem.cylinderType}kg`,
          problem.wish === "money" ? t("Wants the money back") : t("Wants another cylinder"),
        ].join(" · ")}
        actions={<ProblemDecision problem={problem} />}
      />,
    ),
  );
  failedVisits.data?.data.forEach((order) => {
    if (!order.failedVisit) return;
    add(
      "check",
      `visit-${order._id}`,
      <QueueRow
        highlight
        title={orderTitle(order)}
        href={orderHref(order)}
        detail={`${t("Could not deliver")}: ${t(FAILED_VISIT_LABEL[order.failedVisit.reason])} · ${t("Try {{count}}", {
          count: order.failedVisit.count,
        })}`}
        actions={
          <>
            <VisitAgainButton orderId={order._id} />
            <AssignAgentDialog orderId={order._id} currentAgentId={refId(order.deliveryAgent)} isLoaded />
          </>
        }
      />,
    );
  });
  restNotNeeded.data?.data.forEach((order) =>
    add(
      "check",
      `rest-${order._id}`,
      <QueueRow
        highlight={isAskedToComplete(order)}
        title={orderTitle(order)}
        href={orderHref(order)}
        detail={
          isAskedToComplete(order)
            ? [
                t("{{agent}} asks to complete this order.", { agent: refName(order.deliveryAgent!) }),
                t("{{delivered}} of {{ordered}} delivered", {
                  delivered: totalCylinders(deliveredSoFar(order)),
                  ordered: totalCylinders(order.originQuantity),
                }),
              ].join(" ")
            : t("{{delivered}} of {{ordered}} delivered. Customer does not need the rest", {
                delivered: totalCylinders(deliveredSoFar(order)),
                ordered: totalCylinders(order.originQuantity),
              })
        }
        actions={
          <>
            <CompletePartialDialog order={order} />
            {isAskedToComplete(order) && <RejectCompletionButton orderId={order._id} />}
          </>
        }
      />,
    ),
  );
  delivered.data?.data.forEach((order) =>
    add(
      "check",
      order._id,
      <QueueRow
        title={orderTitle(order)}
        href={orderHref(order)}
        highlight={isAskedToComplete(order)}
        detail={`${isAskedToComplete(order) ? `${t("{{agent}} asks to complete this order.", { agent: refName(order.deliveryAgent!) })} ` : ""}${formatCylinderMap(order.originQuantity)} · ${formatMoney(order.totalAmount)} · ${
          order.customerVerifiedAt ? t("Customer confirmed") : t("Customer has not confirmed yet")
        }`}
        actions={
          <>
            <VerifyOrderButton order={order} size="sm" label="Check and complete" />
            {isAskedToComplete(order) && <RejectCompletionButton orderId={order._id} />}
          </>
        }
      />,
    ),
  );
  if (hasDeliveryPro) {
    unconfirmedSlots.data?.data.forEach((order) => {
      if (!order.requestedSlot) return;
      add(
        "slots",
        order._id,
        <QueueRow
          title={orderTitle(order)}
          href={orderHref(order)}
          detail={`${formatDateTime(order.requestedSlot.windowStart)} – ${formatDateTime(order.requestedSlot.windowEnd)}`}
          actions={<ConfirmSlotDialog orderId={order._id} requestedSlot={order.requestedSlot} />}
        />,
      );
    });
  }
  lowStock.data?.forEach((item) =>
    add(
      "stock",
      item.cylinderType,
      <QueueRow
        title={t("{{type}} kg is low", { type: item.cylinderType })}
        detail={t("{{count}} filled left, alert level is {{threshold}}", {
          count: item.filledStock,
          threshold: item.threshold,
        })}
        actions={<RestockDialog cylinderType={item.cylinderType} />}
      />,
    ),
  );
  if (hasIntelligencePro) {
    insights.data?.data.forEach((insight) => {
      const link = insightDrillDownUrl(insight.relatedEntityType, insight.relatedEntityId);
      const close = (status: "actioned" | "dismissed") => updateInsight.mutate({ id: insight._id, status });
      add(
        "insights",
        insight._id,
        <QueueRow
          title={t(insight.message)}
          href={link ?? undefined}
          badge={
            <Badge variant={insight.severity === "critical" ? "destructive" : "outline"}>{t(insight.severity)}</Badge>
          }
          detail={t(insight.category)}
          actions={
            <>
              <Button size="sm" variant="outline" disabled={updateInsight.isPending} onClick={() => close("actioned")}>
                <CheckCircle2 className="h-4 w-4" /> {t("Done")}
              </Button>
              <Button size="sm" variant="ghost" disabled={updateInsight.isPending} onClick={() => close("dismissed")}>
                <X className="h-4 w-4" /> {t("Dismiss")}
              </Button>
            </>
          }
        />,
      );
    });
  }
  if (!isAdmin && hasManagingPro) {
    myRequests.data?.data
      .filter((action) => action.status === "pending")
      .forEach((action) =>
        add(
          "mine",
          action._id,
          <QueueRow
            title={t(action.summary)}
            badge={<Badge variant="warning">{t("Waiting for approval")}</Badge>}
            detail={formatDateTime(action.createdAt)}
          />,
        ),
      );
  }

  const count = (key: QueueKey) => queue.filter((item) => item.key === key).length;
  const tabs = (Object.keys(TAB_LABELS) as QueueKey[]).filter((key) => count(key) > 0);
  // The open tab disappears once its last item is handled.
  const activeTab = tab !== "all" && count(tab) === 0 ? "all" : tab;
  const visible = queue.filter((item) => activeTab === "all" || item.key === activeTab);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Today")}
        help={TUTORIALS.admin.orders}
        description={t("Everything waiting for you, most urgent first.")}
        actions={<NewMenu canAddPeople={isAdmin} />}
      />

      {isAdmin && agencyConfig && <SetupCard agencyId={agencyConfig.agency.id} />}

      {isAdmin &&
        (dashboard ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <KpiCard label={t("Active Deliveries")} value={dashboard.kpis.activeDeliveries} icon={Truck} />
            <KpiCard
              label={t("Collected today")}
              value={
                dayClose
                  ? formatMoney(dayClose.collected.cash + dayClose.collected.upi + dayClose.collected.card)
                  : "—"
              }
              icon={IndianRupee}
              tone="success"
            />
            <Link href="/admin/day-close" className="rounded-xl *:h-full">
              <KpiCard
                label={t("Cash with agents")}
                value={dayClose ? formatMoney(dayClose.cashWithAgents) : "—"}
                icon={BookOpenCheck}
                tone={dayClose && dayClose.cashWithAgents > 0 ? "warning" : "default"}
              />
            </Link>
            {hasUdhar ? (
              <KpiCard
                label={t("Udhar Outstanding")}
                value={formatMoney(dashboard.kpis.udharOutstanding)}
                icon={Wallet}
                tone={dashboard.kpis.udharOutstanding > 0 ? "destructive" : "default"}
              />
            ) : (
              <KpiCard label={t("Cylinders in Stock")} value={dashboard.kpis.cylindersInStock} icon={Flame} />
            )}
          </div>
        ) : (
          <Skeleton className="h-24 w-full" />
        ))}

      {tabs.length > 1 && (
        <Tabs value={activeTab} onValueChange={(next) => setTab(next as QueueKey | "all")}>
          <TabsList aria-label={t("Show")}>
            <TabsTrigger value="all" aria-controls={undefined}>
              {t("All")} <span className="tabular-nums opacity-70">{queue.length}</span>
            </TabsTrigger>
            {tabs.map((key) => (
              <TabsTrigger key={key} value={key} aria-controls={undefined}>
                {t(TAB_LABELS[key])} <span className="tabular-nums opacity-70">{count(key)}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {hasError && (
        <p role="alert" className="rounded-lg bg-bad-bg p-3 text-sm text-bad">
          {t("Some items could not be loaded, so this list may be incomplete.")}{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => sources.filter((query) => query.isError).forEach((query) => query.refetch())}
          >
            {t("Try again")}
          </button>
        </p>
      )}

      {visible.length > 0 ? (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>{activeTab === "all" ? t("Needs action") : t(TAB_LABELS[activeTab])}</CardTitle>
            <span className="text-sm text-muted-foreground">{t("{{count}} open", { count: visible.length })}</span>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {visible.map((item) => (
                <Fragment key={`${item.key}-${item.id}`}>{item.row}</Fragment>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        !hasError && (
          <EmptyState
            icon={CircleCheck}
            title={t("All clear")}
            description={t("New work appears here as soon as it arrives.")}
            action={
              <Button asChild variant="outline">
                <Link href="/admin/orders">{t("View all orders")}</Link>
              </Button>
            }
          />
        )
      )}

      {agencyConfig && <RefillDueCard agencyName={agencyConfig.agency.name} />}
      {/* Owner only, like the udhar figures at the top. */}
      {isAdmin && agencyConfig && hasUdhar && <UdharRemindersCard agencyName={agencyConfig.agency.name} />}
    </div>
  );
}
