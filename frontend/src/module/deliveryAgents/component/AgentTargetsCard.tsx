"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useAgentTargetsApi,
  useCreateTargetApi,
  useDeleteTargetApi,
} from "@/hooks/api/performanceTargets/usePerformanceTargetsApi";
import type { PerformanceTargetPeriod } from "@/types";

// A new metric is a new entry here plus a new case in
// PerformanceTargetsService.computeActualValue, never a schema change.
const METRIC_OPTIONS: { value: string; label: string }[] = [
  { value: "deliveriesCompleted", label: "Deliveries completed" },
  { value: "collectionAmount", label: "Collection amount" },
  { value: "cylindersDelivered", label: "Cylinders delivered" },
  { value: "attendanceRate", label: "Attendance rate (%)" },
];

export function AgentTargetsCard({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const { data: targets } = useAgentTargetsApi(agentId);
  const createTarget = useCreateTargetApi();
  const deleteTarget = useDeleteTargetApi();

  const [metricKey, setMetricKey] = useState(METRIC_OPTIONS[0].value);
  const [period, setPeriod] = useState<PerformanceTargetPeriod>("weekly");
  const [value, setValue] = useState("");

  function handleCreate() {
    const targetValue = Number(value);
    if (!targetValue || targetValue <= 0) {
      toast.error(t("Enter a valid target amount."));
      return;
    }
    createTarget.mutate(
      { userId: agentId, metricKey, period, targetValue },
      { onSuccess: () => { toast.success(t("Target set.")); setValue(""); } },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Targets")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {targets && targets.length > 0 && (
          <div className="space-y-3">
            {targets.map((target) => (
              <div key={target._id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {t(METRIC_OPTIONS.find((m) => m.value === target.metricKey)?.label ?? target.metricKey)}{" "}
                    <span className="text-xs text-muted-foreground">({t(target.period)})</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">
                      {target.actualValue} / {target.targetValue} ({target.achievementPercent}%)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        deleteTarget.mutate(
                          { id: target._id },
                          { onSuccess: () => toast.success(t("Target removed.")) },
                        )
                      }
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={t("Remove target")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.min(target.achievementPercent, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid items-end gap-3 border-t pt-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label>{t("Metric")}</Label>
            <Select value={metricKey} onValueChange={setMetricKey}>
              <SelectTrigger aria-label={t("Metric")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRIC_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {t(option.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("Period")}</Label>
            <Select value={period} onValueChange={(v) => setPeriod(v as PerformanceTargetPeriod)}>
              <SelectTrigger aria-label={t("Period")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">{t("Daily")}</SelectItem>
                <SelectItem value="weekly">{t("Weekly")}</SelectItem>
                <SelectItem value="monthly">{t("Monthly")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="target-value">{t("Target")}</Label>
            <Input id="target-value" type="number" min={1} value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <Button onClick={handleCreate} disabled={createTarget.isPending}>
            {t("Set Target")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
