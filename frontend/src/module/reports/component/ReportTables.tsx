"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
