"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatMoney } from "@/utils/format";
import type { AnalyticsDashboard } from "@/types";

export function TopCustomersCard({ data }: { data: AnalyticsDashboard["topCustomers"] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Top Customers")}</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No orders in this range yet.")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead className="text-right">{t("Orders")}</TableHead>
                <TableHead className="text-right">{t("Spent")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => (
                <TableRow key={c.customerId}>
                  <TableCell>
                    <Link href={`/admin/customers/${c.customerId}`} className="font-medium hover:underline">
                      {c.name}
                    </Link>
                    {c.phone && <p className="text-xs text-muted-foreground">{c.phone}</p>}
                  </TableCell>
                  <TableCell label={t("Orders")} className="text-right">{c.orderCount}</TableCell>
                  <TableCell label={t("Spent")} className="text-right">{formatMoney(c.totalSpent)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function AgentPerformanceCard({ data }: { data: AnalyticsDashboard["agentPerformance"] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Agent Performance")}</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No deliveries in this range yet.")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Agent")}</TableHead>
                <TableHead className="text-right">{t("Delivered")}</TableHead>
                <TableHead className="text-right">{t("Collected")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((a) => (
                <TableRow key={a.agentId}>
                  <TableCell>
                    <Link href={`/admin/delivery-agents/${a.agentId}`} className="font-medium hover:underline">
                      {a.name}
                    </Link>
                  </TableCell>
                  <TableCell label={t("Delivered")} className="text-right">{a.deliveredCount}</TableCell>
                  <TableCell label={t("Collected")} className="text-right">{formatMoney(a.totalCollected)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function AlertsCard({
  lowStock,
  udharOutstanding,
  customersWithBalance,
  showUdhar = true,
}: {
  lowStock: AnalyticsDashboard["lowStock"];
  udharOutstanding: number;
  customersWithBalance: number;
  showUdhar?: boolean;
}) {
  const { t } = useTranslation();
  const hasAlerts = lowStock.length > 0 || (showUdhar && customersWithBalance > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="h-4 w-4 text-warn" /> {t("Alerts")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasAlerts && <p className="text-sm text-muted-foreground">{t("No active alerts. Everything looks healthy.")}</p>}
        {lowStock.map((item) => (
          <div key={item.cylinderType} className="flex items-center justify-between text-sm">
            <span>
              {t("Low stock")}: {item.cylinderType}kg
            </span>
            <Badge variant="destructive">
              {item.filledStock} / {item.threshold}
            </Badge>
          </div>
        ))}
        {showUdhar && customersWithBalance > 0 && (
          <div className="flex items-center justify-between text-sm">
            <Link href="/admin/customers" className="hover:underline">
              {t("Customers with outstanding udhar")}
            </Link>
            <Badge variant="secondary">
              {customersWithBalance} · {formatMoney(udharOutstanding)}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
