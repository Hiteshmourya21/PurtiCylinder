"use client";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";

// Radio buttons where the whole row can be tapped.
export function Choices<T extends string>({
  idPrefix,
  value,
  onChange,
  options,
  twoColumns,
}: {
  idPrefix: string;
  value: T;
  onChange: (next: T) => void;
  options: { value: T; label: string }[];
  twoColumns?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <RadioGroup value={value} onValueChange={(next) => onChange(next as T)} className={cn("gap-2", twoColumns && "grid-cols-2 [&>:last-child:nth-child(odd)]:col-span-2")}>
      {options.map((option) => (
        <Label
          key={option.value}
          htmlFor={`${idPrefix}-${option.value}`}
          className="flex min-h-12 items-center gap-3 rounded-lg border bg-card px-3 text-base font-normal has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent"
        >
          <RadioGroupItem id={`${idPrefix}-${option.value}`} value={option.value} />
          {t(option.label)}
        </Label>
      ))}
    </RadioGroup>
  );
}
