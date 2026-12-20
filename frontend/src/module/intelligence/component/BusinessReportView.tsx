"use client";

import { ClipboardList, IndianRupee, Flame, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatMoney } from "@/utils/format";
import type { BusinessReport } from "@/types";
import { MetricTile } from "./MetricTile";
import { InsightsList } from "./InsightsList";

export function BusinessReportView({ report }: { report: BusinessReport }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">{t("Business Performance Report")}</h2>
        <p className="text-sm text-muted-foreground">
          {formatDate(report.period.from)} — {formatDate(report.period.to)}
          {report.previousPeriod &&
            ` · ${t("vs")} ${formatDate(report.previousPeriod.from)} — ${formatDate(report.previousPeriod.to)}`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile label={t("Orders")} metric={report.sales.orders} icon={ClipboardList} />
        <MetricTile label={t("Revenue")} metric={report.sales.revenue} formatValue={formatMoney} icon={IndianRupee} />
        <MetricTile label={t("Cylinders Ordered")} metric={report.sales.cylindersOrdered} icon={Flame} />
        <MetricTile label={t("New Customers")} metric={report.customers.newCustomers} icon={Users} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile label={t("Outstanding Udhar (net change)")} metric={report.payments.netUdharChange} formatValue={formatMoney} invert />
        <StatCard label={t("Outstanding Udhar (now)")} value={formatMoney(report.payments.outstandingUdharNow)} />
        <StatCard label={t("Collections")} value={formatMoney(report.payments.collections)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Customers")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label={t("Active")} value={report.customers.activeCustomers} />
          <StatCard label={t("Inactive")} value={report.customers.inactiveCustomers.length} />
        </CardContent>
        {report.customers.inactiveCustomers.length > 0 && (
          <CardContent>
            <p className="mb-2 text-sm font-medium">{t("Gone quiet")}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Customer")}</TableHead>
                  <TableHead className="text-right">{t("Days Since Last Order")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.customers.inactiveCustomers.map((c) => (
                  <TableRow key={c.customerId}>
                    <TableCell>{c.name}</TableCell>
                    <TableCell label={t("Days Since Last Order")} className="text-right">{c.daysSinceLastOrder}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Delivery")}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Object.entries(report.delivery.statusBreakdown).map(([status, count]) => (
            <StatCard key={status} label={t(status)} value={count} />
          ))}
        </CardContent>
        {report.delivery.performance && (
          <CardContent className="grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4">
            <StatCard label={t("Orders Assigned")} value={report.delivery.performance.ordersAssigned} />
            <StatCard label={t("Delayed Rate")} value={`${report.delivery.performance.delayedRate}%`} />
            <StatCard label={t("Reassignment Rate")} value={`${report.delivery.performance.reassignmentRate}%`} />
            <StatCard label={t("Reassigned")} value={report.delivery.performance.reassignedCount} />
          </CardContent>
        )}
      </Card>

      {report.inventory.adjustments && report.inventory.adjustments.totalAdjustments > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Manual Inventory Adjustments")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label={t("Total Adjustments")} value={report.inventory.adjustments.totalAdjustments} />
            {Object.entries(report.inventory.adjustments.netDeltaByType).map(([type, net]) => (
              <StatCard key={type} label={t("{{type}}kg net change", { type })} value={net > 0 ? `+${net}` : net} />
            ))}
          </CardContent>
          {report.inventory.adjustments.frequentTargets.length > 0 && (
            <CardContent>
              <p className="mb-2 text-sm font-medium">{t("Frequently adjusted")}</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Target")}</TableHead>
                    <TableHead className="text-right">{t("Adjustment Count")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.inventory.adjustments.frequentTargets.map((target) => (
                    <TableRow key={target.targetId}>
                      <TableCell>{target.name}</TableCell>
                      <TableCell label={t("Adjustment Count")} className="text-right">{target.adjustmentCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          )}
        </Card>
      )}

      {report.inventory.lowStock.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Low Stock")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Cylinder Type")}</TableHead>
                  <TableHead className="text-right">{t("Filled Stock")}</TableHead>
                  <TableHead className="text-right">{t("Threshold")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.inventory.lowStock.map((item) => (
                  <TableRow key={item.cylinderType}>
                    <TableCell>{item.cylinderType}kg</TableCell>
                    <TableCell label={t("Filled Stock")} className="text-right">{item.filledStock}</TableCell>
                    <TableCell label={t("Threshold")} className="text-right">{item.threshold}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {report.management && report.management.agents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Management — Attendance & Targets")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Agent")}</TableHead>
                  <TableHead className="text-right">{t("Days Present")}</TableHead>
                  <TableHead className="text-right">{t("Attendance Rate")}</TableHead>
                  <TableHead>{t("Targets")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.management.agents.map((agent) => (
                  <TableRow key={agent.agentId}>
                    <TableCell>{agent.name}</TableCell>
                    <TableCell label={t("Days Present")} className="text-right">{agent.daysPresent}</TableCell>
                    <TableCell label={t("Attendance Rate")} className="text-right">{agent.attendanceRate}%</TableCell>
                    <TableCell label={t("Targets")}>
                      {agent.targets.length === 0
                        ? "—"
                        : agent.targets.map((tg) => `${tg.metricKey}: ${tg.achievementPercent}%`).join(", ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
