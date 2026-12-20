"use client";

import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDate, formatMoney } from "@/utils/format";

export function IntelligenceTrendChart({
  title,
  data,
}: {
  title: string;
  data: { date: string; orders: number; amount: number }[];
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {t("No data for this range yet.")}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="date" tickFormatter={(v) => formatDate(v)} fontSize={12} />
              <YAxis yAxisId="left" fontSize={12} />
              <YAxis yAxisId="right" orientation="right" fontSize={12} />
              <Tooltip
                labelFormatter={(v) => formatDate(v as string)}
                formatter={(value, name) => (name === "amount" ? formatMoney(Number(value)) : value)}
              />
              <Area yAxisId="left" type="monotone" dataKey="orders" name={t("Orders")} stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.15} />
              <Area yAxisId="right" type="monotone" dataKey="amount" name={t("Amount")} stroke="#22c55e" fill="#22c55e" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
