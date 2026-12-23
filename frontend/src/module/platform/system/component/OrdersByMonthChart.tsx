"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { SystemStats } from "@/types";

export function OrdersByMonthChart({ data }: { data: SystemStats["orders"]["byMonth"] }) {
  const { t, locale } = useTranslation();
  const monthName = (month: string, year?: "numeric") =>
    new Date(`${month}-15T00:00:00`).toLocaleDateString(locale === "hi" ? "hi-IN" : "en-IN", { month: "short", year });

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -16 }}>
          <CartesianGrid vertical={false} className="stroke-muted" />
          <XAxis dataKey="month" tickFormatter={(month) => monthName(month)} tickLine={false} fontSize={12} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
            itemStyle={{ color: "var(--popover-foreground)" }}
            labelFormatter={(month) => monthName(String(month), "numeric")}
          />
          <Bar dataKey="orders" name={t("Orders")} fill="var(--primary)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
