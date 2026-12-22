"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/KpiCard";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgentActivityApi, useAgentCylinderStatsApi } from "@/hooks/api/orders/useOrdersApi";
import { useAgentDeliveryPerformanceApi } from "@/hooks/api/delivery/useDeliveryOpsApi";
import { AgentRatings } from "./AgentRatings";
import { formatDate } from "@/utils/format";

const DELIVERY_EVENT_TYPES = ["delivered", "partial_delivery"];

// Deliveries-over-time comes from the agent's own OrderEvent log — it's the
// only place with a per-delivery timestamp. Fetched here at a much higher
// limit than the "Recent Activity" list needs, since a chart wants the full
// range, not just the last 20. Delivered/collected cylinder counts come from
// the CylinderTransaction audit trail via a dedicated endpoint, since
// standalone empty-pickups never touch an order/OrderEvent at all.
export function AgentPerformance({
  agentId,
  filters,
  hasDeliveryPro = false,
}: {
  agentId: string;
  filters: { from?: string; to?: string };
  hasDeliveryPro?: boolean;
}) {
  const { t } = useTranslation();
  const { data: cylinderStats, isLoading } = useAgentCylinderStatsApi(agentId, filters);
  const { data: activityPage } = useAgentActivityApi(agentId, { ...filters, limit: 500 });
  const { data: deliveryPerf } = useAgentDeliveryPerformanceApi(hasDeliveryPro ? agentId : "", filters);
  const activity = activityPage?.data ?? [];

  const deliveriesOverTime = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const event of activity) {
      if (!DELIVERY_EVENT_TYPES.includes(event.type)) continue;
      const day = event.createdAt.slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    }
    return [...byDay.entries()]
      .map(([date, deliveries]) => ({ date, deliveries }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activity]);

  const deliveredByType = useMemo(
    () =>
      Object.entries(cylinderStats?.deliveredByType ?? {})
        .map(([cylinderType, quantity]) => ({ cylinderType, quantity }))
        .sort((a, b) => b.quantity - a.quantity),
    [cylinderStats],
  );
  const collectedByType = useMemo(
    () =>
      Object.entries(cylinderStats?.collectedByType ?? {})
        .map(([cylinderType, quantity]) => ({ cylinderType, quantity }))
        .sort((a, b) => b.quantity - a.quantity),
    [cylinderStats],
  );

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="space-y-4">
      {hasDeliveryPro && deliveryPerf && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            label={t("Successful delivery rate")}
            value={`${deliveryPerf.successfulDeliveryRate.toFixed(0)}%`}
            tone={deliveryPerf.successfulDeliveryRate >= 80 ? "success" : "default"}
          />
          <KpiCard
            label={t("On-time delivery rate")}
            value={deliveryPerf.onTimeDeliveryRate != null ? `${deliveryPerf.onTimeDeliveryRate.toFixed(0)}%` : t("N/A")}
          />
          <KpiCard
            label={t("Avg. completion time")}
            value={
              deliveryPerf.avgCompletionMinutes != null
                ? t("{{minutes}} min", { minutes: Math.round(deliveryPerf.avgCompletionMinutes) })
                : t("N/A")
            }
          />
          <KpiCard
            label={t("Delayed / Reassigned")}
            value={`${deliveryPerf.delayedCount} / ${deliveryPerf.reassignedCount}`}
            tone={deliveryPerf.delayedCount > 0 ? "warning" : "default"}
          />
        </div>
      )}

      <AgentRatings agentId={agentId} filters={filters} />

      <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Deliveries Over Time")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {deliveriesOverTime.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deliveriesOverTime}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" tickFormatter={(v) => formatDate(v)} fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip labelFormatter={(v) => formatDate(v as string)} />
                <Bar dataKey="deliveries" name={t("Deliveries")} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Cylinders Delivered vs. Collected")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {!cylinderStats || cylinderStats.overTime.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cylinderStats.overTime}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" tickFormatter={(v) => formatDate(v)} fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip labelFormatter={(v) => formatDate(v as string)} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="delivered"
                  name={t("Delivered")}
                  stroke="var(--chart-1)"
                  fill="var(--chart-1)"
                  fillOpacity={0.15}
                />
                <Area
                  type="monotone"
                  dataKey="collected"
                  name={t("Collected (empty)")}
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.15}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Cylinders Delivered by Type")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {deliveredByType.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deliveredByType}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="cylinderType" tickFormatter={(v) => `${v}kg`} fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="quantity" name={t("Quantity")} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Empty Cylinders Collected by Type")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {collectedByType.length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={collectedByType}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="cylinderType" tickFormatter={(v) => `${v}kg`} fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="quantity" name={t("Quantity")} fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  );
}

function EmptyChart() {
  const { t } = useTranslation();
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      {t("No data for this range yet.")}
    </div>
  );
}
