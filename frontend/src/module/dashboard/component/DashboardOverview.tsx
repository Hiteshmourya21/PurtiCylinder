"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDashboardApi } from "@/hooks/api/dashboard/useDashboardApi";

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="text-2xl font-semibold">{value}</CardContent>
    </Card>
  );
}

export function DashboardOverview() {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useDashboardApi();

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return <p className="text-sm text-destructive">{t("Something went wrong. Please try again.")}</p>;
  }

  const totalOrders = Object.values(data.ordersByStatus).reduce((sum, n) => sum + n, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("Total Orders")} value={totalOrders} />
        <StatCard label={t("Pending Orders")} value={data.ordersByStatus.pending ?? 0} />
        <StatCard label={t("Delivered Orders")} value={data.ordersByStatus.delivered ?? 0} />
        <StatCard label={t("Total Collected")} value={data.revenue.totalCollected} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("Udhar Outstanding")} value={data.udhar.totalOutstanding} />
        <StatCard label={t("Customers")} value={data.counts.consumers} />
        <StatCard label={t("Delivery Agents")} value={data.counts.deliveryAgents} />
        <StatCard label={t("Warehouses")} value={data.counts.warehouses} />
      </div>
    </div>
  );
}
