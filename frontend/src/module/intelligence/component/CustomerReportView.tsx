"use client";

import { Package, Flame, Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatMoney } from "@/utils/format";
import type { CustomerReport } from "@/types";
import { MetricTile } from "./MetricTile";
import { InsightsList } from "./InsightsList";
import { IntelligenceTrendChart } from "./IntelligenceTrendChart";
import { CylinderDemandChart } from "@/module/dashboard/component/DashboardCharts";

export function CustomerReportView({ report }: { report: CustomerReport }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{report.entity.name}</h2>
          <p className="text-sm text-muted-foreground">
            {formatDate(report.period.from)} — {formatDate(report.period.to)}
            {report.previousPeriod &&
              ` · ${t("vs")} ${formatDate(report.previousPeriod.from)} — ${formatDate(report.previousPeriod.to)}`}
          </p>
        </div>
        <Badge variant={report.entity.status === "active" ? "outline" : "secondary"}>{t(report.entity.status)}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile label={t("Total Orders")} metric={report.orders.total} icon={Package} />
        <MetricTile label={t("Total Cylinders")} metric={report.orders.cylinders} icon={Flame} />
        <MetricTile label={t("Avg Cylinders / Order")} metric={report.orders.avgCylindersPerOrder} icon={Scale} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Delivery")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          <MiniStat label={t("Delivered")} value={report.delivery.completed} />
          <MiniStat label={t("Partial")} value={report.delivery.partial} />
          <MiniStat label={t("Cancelled")} value={report.delivery.cancelled} />
        </CardContent>
      </Card>

      {(report.orderingPattern.preferredCylinderType ||
        report.orderingPattern.avgIntervalDays != null ||
        report.orderingPattern.mostCommonWeekday) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Ordering Pattern")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {report.orderingPattern.preferredCylinderType && (
              <Row label={t("Preferred Cylinder Type")} value={`${report.orderingPattern.preferredCylinderType}kg`} />
            )}
            {report.orderingPattern.avgIntervalDays != null && (
              <Row label={t("Typical Ordering Interval")} value={t("~{{days}} days", { days: report.orderingPattern.avgIntervalDays })} />
            )}
            {report.orderingPattern.mostCommonWeekday && (
              <Row label={t("Most Common Order Day")} value={t(report.orderingPattern.mostCommonWeekday)} />
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Financial")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label={t("Total Billed")} value={formatMoney(report.financial.totalBilled)} />
            <Row label={t("Total Collected")} value={formatMoney(report.financial.totalCollected)} />
            <Row label={t("Outstanding Udhar")} value={formatMoney(report.financial.outstandingUdhar)} />
            {report.financial.udharLimit != null && <Row label={t("Udhar Limit")} value={formatMoney(report.financial.udharLimit)} />}
          </CardContent>
        </Card>
        <MetricTile
          label={t("Outstanding Udhar (net change this period)")}
          metric={report.financial.netUdharChange}
          formatValue={formatMoney}
          invert
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <IntelligenceTrendChart title={t("Orders Over Time")} data={report.trend} />
        <CylinderDemandChart data={report.cylinderDemand} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Intelligence Summary")}</CardTitle>
        </CardHeader>
        <CardContent>
          <InsightsList insights={report.insights} />
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border p-3 text-center">
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
