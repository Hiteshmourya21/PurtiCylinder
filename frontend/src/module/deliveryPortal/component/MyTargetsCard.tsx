"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Target } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useMyTargetsApi } from "@/hooks/api/performanceTargets/useDeliveryPerformanceTargetsApi";

const METRIC_LABELS: Record<string, string> = {
  deliveriesCompleted: "Deliveries completed",
};

export function MyTargetsCard() {
  const { t } = useTranslation();
  const { data: targets } = useMyTargetsApi();

  if (!targets || targets.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-4 w-4" /> {t("My Targets")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {targets.map((target) => (
          <div key={target._id} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span>{t(METRIC_LABELS[target.metricKey] ?? target.metricKey)}</span>
              <span className="text-muted-foreground">
                {target.actualValue} / {target.targetValue} ({target.achievementPercent}%)
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.min(target.achievementPercent, 100)}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
