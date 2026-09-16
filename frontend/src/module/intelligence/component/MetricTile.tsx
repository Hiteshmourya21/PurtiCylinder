"use client";

import { ArrowUp, ArrowDown, Minus, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { MetricComparison } from "@/types";

// The comparison-engine display primitive — every business/customer/agent
// report tile renders a MetricComparison through this, so "increase/
// decrease/unchanged/insufficient data" always reads the same way across
// the whole module (see Intelligence Pro's comparison engine).
export function MetricTile({
  label,
  metric,
  formatValue,
  icon: Icon,
  invert = false,
}: {
  label: string;
  metric: MetricComparison;
  formatValue?: (n: number) => string;
  icon?: LucideIcon;
  /** true when an increase is bad news (e.g. outstanding Udhar) — flips the up/down coloring. */
  invert?: boolean;
}) {
  const { t } = useTranslation();
  const format = formatValue ?? ((n: number) => String(n));
  const isUp = metric.direction === "increase";
  const isDown = metric.direction === "decrease";
  const isGood = invert ? isDown : isUp;
  const isBad = invert ? isUp : isDown;

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 py-5">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight">{format(metric.current)}</p>
          <p
            className={cn(
              "mt-1 flex items-center gap-1 text-xs font-medium",
              isGood && "text-green-600 dark:text-green-500",
              isBad && "text-destructive",
              !isGood && !isBad && "text-muted-foreground",
            )}
          >
            {isUp && <ArrowUp className="h-3 w-3" />}
            {isDown && <ArrowDown className="h-3 w-3" />}
            {!isUp && !isDown && <Minus className="h-3 w-3" />}
            {metric.direction === "insufficient_data"
              ? t("No prior data")
              : metric.changePct == null
                ? t("New")
                : `${Math.abs(metric.changePct).toFixed(0)}%`}
            <span className="font-normal text-muted-foreground">{t("vs previous period")}</span>
          </p>
        </div>
        {Icon && (
          <div className="shrink-0 rounded-lg bg-primary/10 p-2.5 text-primary">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
