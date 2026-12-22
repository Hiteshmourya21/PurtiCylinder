"use client";

import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/utilities/useTranslation";

export type DateRangePreset = "today" | "7d" | "30d" | "custom";

export interface DateRange {
  from: string; // yyyy-mm-dd
  to: string;
}

export function presetToRange(preset: DateRangePreset): DateRange {
  const to = new Date();
  const from = new Date();
  if (preset === "today") {
    // from stays as today
  } else if (preset === "7d") {
    from.setDate(from.getDate() - 6);
  } else if (preset === "30d") {
    from.setDate(from.getDate() - 29);
  }
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(from), to: iso(to) };
}

export function DateRangeFilter({ onChange }: { onChange: (range: DateRange) => void }) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<DateRangePreset>("30d");
  const [custom, setCustom] = useState<DateRange>(presetToRange("30d"));

  function handlePresetChange(next: DateRangePreset) {
    setPreset(next);
    if (next !== "custom") {
      const range = presetToRange(next);
      setCustom(range);
      onChange(range);
    }
  }

  function handleCustomChange(field: "from" | "to", value: string) {
    const next = { ...custom, [field]: value };
    setCustom(next);
    if (next.from && next.to) onChange(next);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 max-md:min-w-36 max-md:flex-1">
      <Select value={preset} onValueChange={(v) => handlePresetChange(v as DateRangePreset)}>
        <SelectTrigger className="w-40 max-md:min-w-36 max-md:flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="today">{t("Today")}</SelectItem>
          <SelectItem value="7d">{t("Last 7 days")}</SelectItem>
          <SelectItem value="30d">{t("Last 30 days")}</SelectItem>
          <SelectItem value="custom">{t("Custom range")}</SelectItem>
        </SelectContent>
      </Select>
      {preset === "custom" && (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={custom.from}
            onChange={(e) => handleCustomChange("from", e.target.value)}
            className="w-40"
          />
          <span className="text-sm text-muted-foreground">{t("to")}</span>
          <Input
            type="date"
            value={custom.to}
            onChange={(e) => handleCustomChange("to", e.target.value)}
            className="w-40"
          />
        </div>
      )}
    </div>
  );
}
