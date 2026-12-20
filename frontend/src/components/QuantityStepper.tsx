"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/utilities/useTranslation";

// One cylinder size with large plus and minus buttons, for use on a phone with
// one hand. The number can also be typed.
export function QuantityStepper({
  type,
  value,
  onChange,
  max,
  hint,
}: {
  type: string;
  value: number;
  onChange: (next: number) => void;
  max?: number;
  hint?: string;
}) {
  const { t } = useTranslation();
  const set = (next: number) => onChange(Math.max(0, Math.min(max ?? Infinity, Math.floor(next) || 0)));

  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-heading text-lg font-bold">{type} kg</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="size-12"
          disabled={value <= 0}
          aria-label={t("One less {{type}} kg", { type })}
          onClick={() => set(value - 1)}
        >
          <Minus className="h-5 w-5" />
        </Button>
        <Input
          id={`cylinder-${type}`}
          inputMode="numeric"
          value={value}
          aria-label={`${type} kg`}
          onChange={(e) => set(Number(e.target.value))}
          onFocus={(e) => e.target.select()}
          className="h-12 w-14 px-1 text-center text-lg font-bold tabular-nums md:h-12 md:text-lg"
        />
        <Button
          type="button"
          variant="outline"
          className="size-12"
          disabled={max !== undefined && value >= max}
          aria-label={t("One more {{type}} kg", { type })}
          onClick={() => set(value + 1)}
        >
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
