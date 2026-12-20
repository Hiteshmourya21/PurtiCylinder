"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard } from "@/components/KpiCard";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { DisableLoginToggle } from "@/components/DisableLoginToggle";
import { Wallet, Flame } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserDetailApi } from "@/hooks/api/users/useUsersApi";
import { useOrdersListApi, useAgentActivityApi, useAgentCashInHandApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatCylinderMap, formatDateTime, formatMoney } from "@/utils/format";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import { ProfileEditForm } from "@/module/users/component/ProfileEditForm";
import { InventoryAdjustmentDialog } from "@/module/inventoryAdjustments/component/InventoryAdjustmentDialog";
import { InventoryAdjustmentHistory } from "@/module/inventoryAdjustments/component/InventoryAdjustmentHistory";
import { AgentPerformance } from "./AgentPerformance";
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
  extra_load_requested: "Extra cylinders requested",
  extra_load_approved: "Extra cylinders approved",
  extra_load_rejected: "Extra cylinders not approved",
  cancelled: "Cancelled",
  payment_recorded: "Payment recorded",
  customer_verified: "Customer confirmed delivery",
  admin_verified: "Verified by admin",
};

export function DeliveryAgentDetail({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const { data: agent, isLoading } = useUserDetailApi(agentId, { refetchInterval: 15_000 });
  const { data: orders } = useOrdersListApi({
    deliveryAgent: agentId,
    from: dateRange?.from,
    to: dateRange?.to,
    limit: 100,
  });
  const { data: cashInHand } = useAgentCashInHandApi(agentId);
  const { data: activity } = useAgentActivityApi(agentId, { from: dateRange?.from, to: dateRange?.to, limit: 20 });
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!agent) return <p className="text-muted-foreground">{t("Delivery agent not found.")}</p>;

  const assignedOrders = orders?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{agent.name}</h1>
          <p className="text-sm text-muted-foreground">
            {agent.email} {agent.phone ? `· ${agent.phone}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={agent.isAvailable === false ? "secondary" : "outline"}>
            {agent.isAvailable === false ? t("On delivery") : t("Available")}
          </Badge>
          <DisableLoginToggle user={agent} role="delivery_agent" />
          <DateRangeFilter onChange={setDateRange} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2">
        <KpiCard
          label={t("Unreconciled Cash")}
          value={formatMoney(cashInHand?.cashInHand ?? 0)}
          icon={Wallet}
          tone={cashInHand && cashInHand.cashInHand > 0 ? "warning" : "default"}
        />
        <KpiCard label={t("Filled Cylinders in Truck")} value={formatCylinderMap(agent.filledInventory)} icon={Flame} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t("Overview")}</TabsTrigger>
          <TabsTrigger value="performance">{t("Performance")}</TabsTrigger>
          {hasManagingPro && <TabsTrigger value="attendance">{t("Attendance & Targets")}</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="space-y-6 pt-4">
          <ProfileEditForm user={agent} role="delivery_agent" />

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
            <CardContent className="flex gap-8 text-sm">
              <div>
                <p className="text-muted-foreground">{t("Filled")}</p>
                <p className="font-medium">{formatCylinderMap(agent.filledInventory)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t("Empty")}</p>
                <p className="font-medium">{formatCylinderMap(agent.emptyInventory)}</p>
              </div>
            </CardContent>
          </Card>

          {hasDeliveryPro && <InventoryAdjustmentHistory targetUserId={agentId} />}

          <Card>
            <CardHeader>
              <CardTitle>{t("Assigned Orders")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Order")}</TableHead>
                    <TableHead>{t("Status")}</TableHead>
                    <TableHead className="text-right">{t("Amount")}</TableHead>
                    <TableHead className="text-right">{t("Actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignedOrders.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        {t("No orders assigned.")}
                      </TableCell>
                    </TableRow>
                  )}
                  {assignedOrders.map((order) => (
                    <TableRow key={order._id}>
                      <TableCell className="font-mono text-xs">
                        <Link href={`/admin/orders/${order._id}`} className="text-link hover:underline">
                          #{order._id.slice(-6).toUpperCase()}
                        </Link>
                      </TableCell>
                      <TableCell label={t("Status")}>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell label={t("Amount")} className="text-right">{formatMoney(order.totalAmount)}</TableCell>
                      <TableCell className="text-right">
                        {order.status === "delivered" ? (
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/admin/orders/${order._id}`}>{t("Verify")}</Link>
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/admin/orders/${order._id}`}>{t("View")}</Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("Recent Activity")}</CardTitle>
            </CardHeader>
            <CardContent>
              {!activity || activity.data.length === 0 ? (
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
                            <Link href={`/admin/orders/${event.order._id}`} className="hover:underline">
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

        <TabsContent value="performance" className="pt-4">
          <AgentPerformance
            agentId={agentId}
            filters={{ from: dateRange?.from, to: dateRange?.to }}
            hasDeliveryPro={hasDeliveryPro}
          />
        </TabsContent>

        {hasManagingPro && (
          <TabsContent value="attendance" className="space-y-6 pt-4">
            <AgentTargetsCard agentId={agentId} />
            <AttendanceHistoryCard agentId={agentId} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
