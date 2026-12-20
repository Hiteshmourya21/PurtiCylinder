"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatMoney } from "@/utils/format";
import type { Order } from "@/types";

// Two single-axis charts rather than one dual-axis chart — order count and
// rupee amounts are different scales, and overlaying them on shared axes
// would misrepresent both.
export function CustomerTrends({ orders }: { orders: Order[] }) {
  const { t } = useTranslation();

  const { overTime, cylinderBreakdown } = useMemo(() => {
    const byDay = new Map<string, { date: string; orders: number; spend: number }>();
    const byType = new Map<string, number>();

    for (const order of orders) {
      const day = order.createdAt.slice(0, 10);
      const entry = byDay.get(day) ?? { date: day, orders: 0, spend: 0 };
      entry.orders += 1;
      entry.spend += order.amountCollected;
      byDay.set(day, entry);

      for (const [type, qty] of Object.entries(order.originQuantity)) {
        byType.set(type, (byType.get(type) ?? 0) + qty);
      }
    }

    return {
      overTime: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
      cylinderBreakdown: [...byType.entries()]
        .map(([cylinderType, quantity]) => ({ cylinderType, quantity }))
        .sort((a, b) => b.quantity - a.quantity),
    };
  }, [orders]);

  if (orders.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          {t("No orders yet — trends will appear once this customer starts ordering.")}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Orders Over Time")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overTime}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tickFormatter={(v) => formatDate(v)} fontSize={12} />
              <YAxis fontSize={12} allowDecimals={false} />
              <Tooltip labelFormatter={(v) => formatDate(v as string)} />
              <Area
                type="monotone"
                dataKey="orders"
                name={t("Orders")}
                stroke="var(--chart-1)"
                fill="var(--chart-1)"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Spend Over Time")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overTime}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tickFormatter={(v) => formatDate(v)} fontSize={12} />
              <YAxis fontSize={12} tickFormatter={(v) => formatMoney(v)} width={70} />
              <Tooltip labelFormatter={(v) => formatDate(v as string)} formatter={(v) => formatMoney(Number(v))} />
              <Area
                type="monotone"
                dataKey="spend"
                name={t("Spend")}
                stroke="#22c55e"
                fill="#22c55e"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">{t("Cylinder Type Breakdown")}</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cylinderBreakdown}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="cylinderType" tickFormatter={(v) => `${v}kg`} fontSize={12} />
              <YAxis fontSize={12} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="quantity" name={t("Quantity")} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
