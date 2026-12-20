"use client";

import { useState } from "react";
import { ClipboardList, Clock, Truck, CheckCircle2, ShieldCheck, IndianRupee, Wallet, Flame } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { KpiCard } from "@/components/KpiCard";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDashboardApi } from "@/hooks/api/dashboard/useDashboardApi";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { formatMoney } from "@/utils/format";
import { QuickActions } from "./QuickActions";
import {
  OrdersOverTimeChart,
  OrdersByStatusChart,
  CylinderDemandChart,
  PaymentBreakdownChart,
} from "./DashboardCharts";
import { TopCustomersCard, AgentPerformanceCard, AlertsCard } from "./DashboardTables";
import { RecentOrdersCard } from "./RecentOrdersCard";
import { AdvancedAnalytics } from "./AdvancedAnalytics";

export function DashboardOverview() {
  const { t } = useTranslation();
  const [range, setRange] = useState<DateRange | null>(null);
  const { data, isLoading, isError } = useDashboardApi(range ? { from: range.from, to: range.to } : undefined);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Dashboard")}
        description={t("A live operational view of your agency.")}
        actions={<DateRangeFilter onChange={setRange} />}
      />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : isError || !data ? (
        <p className="text-sm text-destructive">{t("Something went wrong. Please try again.")}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label={t("Total Orders")} value={data.kpis.totalOrders} icon={ClipboardList} />
            <KpiCard
              label={t("Pending Orders")}
              value={data.kpis.pendingOrders}
              icon={Clock}
              tone={data.kpis.pendingOrders > 0 ? "warning" : "default"}
            />
            <KpiCard label={t("Active Deliveries")} value={data.kpis.activeDeliveries} icon={Truck} />
            <KpiCard label={t("Completed Deliveries")} value={data.kpis.completedDeliveries} icon={CheckCircle2} tone="success" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label={t("Awaiting Verification")}
              value={data.kpis.pendingVerification}
              icon={ShieldCheck}
              tone={data.kpis.pendingVerification > 0 ? "warning" : "default"}
            />
            <KpiCard label={t("Revenue Collected")} value={formatMoney(data.kpis.revenue)} icon={IndianRupee} tone="success" />
            {hasUdhar && (
              <KpiCard
                label={t("Udhar Outstanding")}
                value={formatMoney(data.kpis.udharOutstanding)}
                icon={Wallet}
                tone={data.kpis.udharOutstanding > 0 ? "destructive" : "default"}
              />
            )}
            <KpiCard label={t("Cylinders in Stock")} value={data.kpis.cylindersInStock} icon={Flame} />
          </div>

          <QuickActions />

          <AdvancedAnalytics range={range} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <OrdersOverTimeChart data={data.ordersOverTime} />
            <OrdersByStatusChart data={data.ordersByStatus} />
            <CylinderDemandChart data={data.cylinderDemand} />
            <PaymentBreakdownChart data={data.paymentVsUdhar} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <RecentOrdersCard />
            <AlertsCard
              lowStock={data.lowStock}
              udharOutstanding={data.udhar.totalOutstanding}
              customersWithBalance={data.udhar.customersWithBalance}
              showUdhar={hasUdhar}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TopCustomersCard data={data.topCustomers} />
            <AgentPerformanceCard data={data.agentPerformance} />
          </div>
        </>
      )}
    </div>
  );
}
