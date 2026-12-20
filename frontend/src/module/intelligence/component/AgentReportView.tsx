"use client";

import { Package, Flame, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatMoney } from "@/utils/format";
import type { AgentReport } from "@/types";
import { MetricTile } from "./MetricTile";
import { InsightsList } from "./InsightsList";
import { IntelligenceTrendChart } from "./IntelligenceTrendChart";

export function AgentReportView({ report }: { report: AgentReport }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">{report.entity.name}</h2>
        <p className="text-sm text-muted-foreground">
          {formatDate(report.period.from)} — {formatDate(report.period.to)}
          {report.previousPeriod &&
            ` · ${t("vs")} ${formatDate(report.previousPeriod.from)} — ${formatDate(report.previousPeriod.to)}`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile label={t("Orders Assigned")} metric={report.delivery.ordersAssigned} icon={Package} />
        <MetricTile label={t("Cylinders Delivered")} metric={report.delivery.cylindersDelivered} icon={Flame} />
        <MetricTile label={t("Completion Rate")} metric={report.delivery.completionRate} formatValue={(n) => `${n.toFixed(0)}%`} icon={CheckCircle2} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Delivery Breakdown")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          <MiniStat label={t("Delivered")} value={report.delivery.completed} />
          <MiniStat label={t("Partial")} value={report.delivery.partial} />
          <MiniStat label={t("Cancelled")} value={report.delivery.cancelled} />
        </CardContent>
      </Card>

      {report.attendance && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Attendance")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <MiniStat label={t("Days Present")} value={report.attendance.daysPresent} />
            <MiniStat label={t("Attendance Rate")} value={report.attendance.attendanceRate} suffix="%" />
            <MiniStat label={t("Working Hours")} value={Math.round(report.attendance.totalWorkingMinutes / 60)} suffix="h" />
          </CardContent>
        </Card>
      )}

      {report.targets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Target Performance")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Metric")}</TableHead>
                  <TableHead className="text-right">{t("Target")}</TableHead>
                  <TableHead className="text-right">{t("Achieved")}</TableHead>
                  <TableHead className="text-right">{t("Achievement %")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.targets.map((target, i) => (
                  <TableRow key={i}>
                    <TableCell>{target.metricKey}</TableCell>
                    <TableCell label={t("Target")} className="text-right">{target.targetValue}</TableCell>
                    <TableCell label={t("Achieved")} className="text-right">{target.actualValue}</TableCell>
                    <TableCell label={t("Achievement %")} className="text-right">{target.achievementPercent}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <div className="text-sm text-muted-foreground">{t("Total Collected")}: {formatMoney(report.delivery.totalCollected)}</div>

      <IntelligenceTrendChart title={t("Delivery Performance Trend")} data={report.trend} />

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

function MiniStat({ label, value, suffix = "" }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="rounded-md border p-3 text-center">
      <p className="text-lg font-semibold">
        {value}
        {suffix}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
