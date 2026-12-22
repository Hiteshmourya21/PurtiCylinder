"use client";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface CylinderQuantityFieldsProps {
  cylinderTypes: string[];
  values: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
  unitLabel?: string; // e.g. "kg" for quantity forms, "₹" for price forms
  allowNegative?: boolean; // manual stock adjustments (recounts, breakage) need signed deltas
  idPrefix?: string; // when one page shows these fields twice
  hintFor?: (type: string) => string | undefined; // small helper text under each field, e.g. "12 in truck"
}

// Renders one numeric input per agency-configured cylinder type — the
// generic building block for order-quantity forms, per-customer price
// overrides, and factory-movement quantity forms. Was copy-pasted
// per-page in the old frontend; built once here instead.
export function CylinderQuantityFields({
  cylinderTypes,
  values,
  onChange,
  unitLabel,
  allowNegative,
  hintFor,
  idPrefix = "cylinder",
}: CylinderQuantityFieldsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {cylinderTypes.map((type) => {
        const hint = hintFor?.(type);
        return (
          <div key={type} className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-${type}`}>
              {type}kg {unitLabel ? `(${unitLabel})` : ""}
            </Label>
            <Input
              id={`${idPrefix}-${type}`}
              type="number"
              inputMode={allowNegative ? undefined : "decimal"}
              min={allowNegative ? undefined : 0}
              value={values[type] ?? ""}
              onChange={(e) => onChange({ ...values, [type]: Number(e.target.value) || 0 })}
            />
            {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
          </div>
        );
      })}
    </div>
  );
}
