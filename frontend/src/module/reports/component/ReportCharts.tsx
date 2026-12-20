"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatMoney } from "@/utils/format";
import type { AnalyticsDashboard } from "@/types";
import { ORDER_STATUS_STYLES } from "@/module/orders/util/statusStyles";

const PIE_COLORS = ["var(--chart-1)", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#a855f7", "#84cc16"];

export function OrdersOverTimeChart({ data }: { data: AnalyticsDashboard["ordersOverTime"] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Orders & Revenue Over Time")}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {data.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tickFormatter={(v) => formatDate(v)} fontSize={12} />
              <YAxis yAxisId="left" fontSize={12} />
              <YAxis yAxisId="right" orientation="right" fontSize={12} />
              <Tooltip
                labelFormatter={(v) => formatDate(v as string)}
                formatter={(value, name) => (name === "revenue" ? formatMoney(Number(value)) : value)}
              />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="orders"
                name={t("Orders")}
                stroke="var(--chart-1)"
                fill="var(--chart-1)"
                fillOpacity={0.15}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="revenue"
                name={t("Revenue")}
                stroke="#22c55e"
                fill="#22c55e"
                fillOpacity={0.15}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function OrdersByStatusChart({ data }: { data: Record<string, number> }) {
  const { t } = useTranslation();
  const chartData = Object.entries(data)
    .filter(([, count]) => count > 0)
    .map(([status, count]) => ({
      name: t(ORDER_STATUS_STYLES[status as keyof typeof ORDER_STATUS_STYLES]?.label ?? status),
      value: count,
    }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Orders by Status")}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {chartData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={90} label>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function CylinderDemandChart({ data }: { data: AnalyticsDashboard["cylinderDemand"] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Cylinder Demand")}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {data.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="cylinderType" tickFormatter={(v) => `${v}kg`} fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Bar dataKey="quantity" name={t("Quantity")} fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function PaymentBreakdownChart({ data }: { data: Record<string, number> }) {
  const { t } = useTranslation();
  const chartData = Object.entries(data)
    .filter(([, amount]) => amount > 0)
    .map(([method, amount]) => ({ name: t(method), value: amount }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Payment Method Breakdown")}</CardTitle>
      </CardHeader>
      <CardContent className="h-72">
        {chartData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={90} label>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => formatMoney(Number(value))} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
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
