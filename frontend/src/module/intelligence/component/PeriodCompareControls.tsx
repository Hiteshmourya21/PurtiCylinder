"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { DateRangeFilter, type DateRange } from "@/components/DateRangeFilter";
import { useTranslation } from "@/hooks/utilities/useTranslation";

export function PeriodCompareControls({
  onRangeChange,
  compare,
  onCompareChange,
}: {
  onRangeChange: (range: DateRange) => void;
  compare: boolean;
  onCompareChange: (compare: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <DateRangeFilter onChange={onRangeChange} />
      <div className="flex items-center gap-2">
        <Checkbox id="compare-previous" checked={compare} onCheckedChange={(v) => onCompareChange(v === true)} />
        <Label htmlFor="compare-previous" className="text-sm font-normal">
          {t("Compare with previous equivalent period")}
        </Label>
      </div>
    </div>
  );
}
