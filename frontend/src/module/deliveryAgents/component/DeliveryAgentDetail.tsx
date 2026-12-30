"use client";

import { useState } from "react";
import Link from "next/link";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CallButton } from "@/components/CallButton";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { KpiCard } from "@/components/KpiCard";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { DisableLoginToggle } from "@/components/DisableLoginToggle";
import { Wallet, Flame } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useOrdersListApi, useAgentActivityApi, useAgentCashInHandApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatCylinderMap, formatDateTime, formatMoney } from "@/utils/format";
import { OrderHistoryTable } from "@/module/orders/component/OrderHistoryTable";
import { PersonPermissions } from "@/module/users/component/PersonPermissions";
import { ProfileEditForm } from "@/module/users/component/ProfileEditForm";
import { InventoryAdjustmentDialog } from "@/module/inventoryAdjustments/component/InventoryAdjustmentDialog";
import { InventoryAdjustmentHistory } from "@/module/inventoryAdjustments/component/InventoryAdjustmentHistory";
import { DeletePersonCard, DeletionNotice } from "@/module/accountDeletion/component/PersonDeletion";
import { AgentPerformance } from "@/components/LazyCharts";
import { AttendanceHistoryCard } from "./AttendanceHistoryCard";
import { AgentTargetsCard } from "./AgentTargetsCard";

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

export function DeliveryAgentDetail({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState("overview");
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const { data: agent, isLoading, error, refetch } = useUserDetailApi(agentId, { refetchInterval: 15_000 });
  const ordersQuery = useOrdersListApi({
    deliveryAgent: agentId,
    from: dateRange?.from,
    to: dateRange?.to,
    limit: 100,
  });
  const orders = ordersQuery.data;
  const { data: cashInHand } = useAgentCashInHandApi(agentId);
  const activityQuery = useAgentActivityApi(agentId, { from: dateRange?.from, to: dateRange?.to, limit: 20 });
  const activity = activityQuery.data;
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!agent) return <LoadError error={error} notFound={t("Delivery agent not found.")} onRetry={refetch} />;

  const assignedOrders = orders?.data ?? [];
  const isDeleted = !!agent.deletedAt;

  return (
    <div className="space-y-4">
      <PageHeader
        back={{ href: "/admin/delivery-agents", label: t("Back to agents") }}
        title={agent.name}
        description={isDeleted ? undefined : [agent.phone, agent.email].filter(Boolean).join(" · ")}
        actions={
          <>
            {!isDeleted && (
              <Badge variant={agent.isAvailable === false ? "secondary" : "outline"}>
                {agent.isAvailable === false ? t("On delivery") : t("Available")}
              </Badge>
            )}
            {agent.phone && <CallButton phone={agent.phone} />}
            {!isDeleted && <DisableLoginToggle user={agent} role="delivery_agent" />}
          </>
        }
      />

      <DeletionNotice user={agent} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2">
        <KpiCard
          label={t("Cash not counted yet")}
          value={cashInHand && formatMoney(cashInHand.cashInHand)}
          icon={Wallet}
          tone={cashInHand && cashInHand.cashInHand > 0 ? "warning" : "default"}
        />
        <KpiCard label={t("Filled Cylinders in Truck")} value={formatCylinderMap(agent.filledInventory)} icon={Flame} />
      </div>

      <Tabs value={isDeleted && tab === "profile" ? "overview" : tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="overview">{t("Overview")}</TabsTrigger>
            <TabsTrigger value="performance">{t("Performance")}</TabsTrigger>
            {hasManagingPro && <TabsTrigger value="attendance">{t("Attendance & Targets")}</TabsTrigger>}
            <TabsTrigger value="truck">{t("Truck")}</TabsTrigger>
            {!isDeleted && <TabsTrigger value="profile">{t("Profile")}</TabsTrigger>}
          </TabsList>
          {/* Hidden, not removed, on other tabs so it keeps the chosen dates. */}
          <div className={tab === "overview" || tab === "performance" ? "max-sm:w-full" : "hidden"}>
            <DateRangeFilter onChange={setDateRange} />
          </div>
        </div>

        <TabsContent value="overview" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("Assigned Orders")}</CardTitle>
            </CardHeader>
            <CardContent>
              {orders ? (
                <OrderHistoryTable orders={assignedOrders} emptyText={t("No orders assigned.")} />
              ) : (
                <SectionPending query={ordersQuery} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("Recent Activity")}</CardTitle>
            </CardHeader>
            <CardContent>
              {!activity ? (
                <SectionPending query={activityQuery} />
              ) : activity.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No activity in this range.")}</p>
              ) : (
                <ol className="space-y-4 border-l pl-4">
                  {activity.data.map((event) => (
                    <li key={event._id} className="relative">
                      <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-primary" />
                      <p className="text-sm font-medium">{t(EVENT_LABELS[event.type] ?? event.type)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(event.createdAt)}
                        {event.order && (
                          <>
                            {" · "}
                            <Link href={`/admin/orders/${event.order._id}`} className="tap hover:underline">
                              #{event.order._id.slice(-6).toUpperCase()}
                            </Link>
                          </>
                        )}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="pt-2">
          <AgentPerformance
            agentId={agentId}
            filters={{ from: dateRange?.from, to: dateRange?.to }}
            hasDeliveryPro={hasDeliveryPro}
          />
        </TabsContent>

        {hasManagingPro && (
          <TabsContent value="attendance" className="space-y-4 pt-2">
            <AgentTargetsCard agentId={agentId} />
            <AttendanceHistoryCard agentId={agentId} />
          </TabsContent>
        )}

        <TabsContent value="truck" className="space-y-4 pt-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{t("Truck Inventory")}</CardTitle>
              {hasDeliveryPro && (
                <InventoryAdjustmentDialog
                  targetUserId={agentId}
                  targetType="agent"
                  currentFilled={agent.filledInventory ?? {}}
                  currentEmpty={agent.emptyInventory ?? {}}
                />
              )}
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-muted-foreground">{t("Filled")}</p>
                <p className="font-heading text-xl font-bold">{formatCylinderMap(agent.filledInventory)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t("Empty")}</p>
                <p className="font-heading text-xl font-bold">{formatCylinderMap(agent.emptyInventory)}</p>
              </div>
              {Object.values(agent.faultyInventory ?? {}).some((qty) => qty > 0) && (
                <div>
                  <p className="text-muted-foreground">{t("Faulty")}</p>
                  <p className="font-heading text-xl font-bold">{formatCylinderMap(agent.faultyInventory)}</p>
                </div>
              )}
            </CardContent>
          </Card>
          {hasDeliveryPro && <InventoryAdjustmentHistory targetUserId={agentId} />}
        </TabsContent>

        <TabsContent value="profile" className="space-y-4 pt-2">
          <PersonPermissions user={agent} />
          <ProfileEditForm user={agent} role="delivery_agent" />
          <DeletePersonCard user={agent} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
