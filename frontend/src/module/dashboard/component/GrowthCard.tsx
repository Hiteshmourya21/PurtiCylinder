import type { LucideIcon } from "lucide-react";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";

// A headline number + a growth delta is a comparison, not a chart — this is
// the correct form for "how much did we grow vs. last period" (see
// dataviz guidance: a single comparison belongs on a stat tile, not forced
// into a trend line with two overlapping periods).
export function GrowthCard({
  label,
  value,
  changePct,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  changePct: number | null;
  icon?: LucideIcon;
}) {
  const { t } = useTranslation();
  const isUp = changePct != null && changePct > 0.5;
  const isDown = changePct != null && changePct < -0.5;

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 py-5">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight">{value}</p>
          <p
            className={cn(
              "mt-1 flex items-center gap-1 text-xs font-medium",
              isUp && "text-green-600 dark:text-green-500",
              isDown && "text-destructive",
              !isUp && !isDown && "text-muted-foreground",
            )}
          >
            {isUp && <ArrowUp className="h-3 w-3" />}
            {isDown && <ArrowDown className="h-3 w-3" />}
            {!isUp && !isDown && <Minus className="h-3 w-3" />}
            {changePct == null ? t("New") : `${Math.abs(changePct).toFixed(0)}%`}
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
