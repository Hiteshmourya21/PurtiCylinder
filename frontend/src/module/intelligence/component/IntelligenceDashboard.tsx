"use client";

import { useState } from "react";
import { ClipboardList, IndianRupee, Flame, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useIntelligenceDashboardApi } from "@/hooks/api/intelligence/useIntelligenceApi";
import { formatMoney } from "@/utils/format";
import type { DateRange } from "@/components/DateRangeFilter";
import { MetricTile } from "./MetricTile";
import { InsightsList } from "./InsightsList";
import { PeriodCompareControls } from "./PeriodCompareControls";
import { OrdersByStatusChart, CylinderDemandChart } from "@/module/dashboard/component/DashboardCharts";

export function IntelligenceDashboard() {
  const { t } = useTranslation();
  const [range, setRange] = useState<DateRange | null>(null);
  const [compare, setCompare] = useState(true);
  const { data: report, isLoading } = useIntelligenceDashboardApi({ from: range?.from, to: range?.to, compare });

  return (
    <div className="space-y-6">
      <PeriodCompareControls onRangeChange={setRange} compare={compare} onCompareChange={setCompare} />

      {isLoading || !report ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricTile label={t("Orders")} metric={report.sales.orders} icon={ClipboardList} />
            <MetricTile label={t("Revenue")} metric={report.sales.revenue} formatValue={formatMoney} icon={IndianRupee} />
            <MetricTile label={t("Cylinders Ordered")} metric={report.sales.cylindersOrdered} icon={Flame} />
            <MetricTile label={t("New Customers")} metric={report.customers.newCustomers} icon={Users} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SimpleStat label={t("Active Customers")} value={report.customers.activeCustomers} />
            <SimpleStat label={t("Inactive Customers")} value={report.customers.inactiveCustomers.length} />
            <SimpleStat label={t("Outstanding Udhar")} value={formatMoney(report.payments.outstandingUdharNow)} />
            <SimpleStat label={t("Low Stock Types")} value={report.inventory.lowStock.length} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <OrdersByStatusChart data={report.delivery.statusBreakdown} />
            <CylinderDemandChart data={report.inventory.cylinderDemand} />
          </div>

          {report.management && report.management.agents.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("Agent Attendance & Targets")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {report.management.agents.map((agent) => (
                  <div key={agent.agentId} className="flex items-center justify-between rounded-md border p-2 text-sm">
                    <span className="font-medium">{agent.name}</span>
                    <span className="text-muted-foreground">
                      {t("{{days}} days present · {{rate}}% attendance", {
                        days: agent.daysPresent,
                        rate: agent.attendanceRate,
                      })}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("Key Insights")}</CardTitle>
            </CardHeader>
            <CardContent>
              <InsightsList insights={report.insights} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function SimpleStat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="py-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  );
}
