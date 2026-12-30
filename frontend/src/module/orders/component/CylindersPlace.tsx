"use client";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order } from "@/types";
import { refName } from "@/utils/format";

export type CylindersAt = "truck" | "warehouse";

/** Loaded cylinders nobody received: still on the truck, or already back. */
export function CylindersPlace({
  order,
  value,
  onChange,
}: {
  order: Order;
  value: CylindersAt;
  onChange: (next: CylindersAt) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <Label>{t("Where are the undelivered cylinders?")}</Label>
      <RadioGroup value={value} onValueChange={(next) => onChange(next as CylindersAt)}>
        <div className="flex items-center gap-2">
          <RadioGroupItem id="rest-truck" value="truck" />
          <Label htmlFor="rest-truck" className="font-normal">
            {t("On the agent's truck")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem id="rest-warehouse" value="warehouse" />
          <Label htmlFor="rest-warehouse" className="font-normal">
            {t("Back in {{name}}", { name: refName(order.sourceWarehouse) })}
          </Label>
        </div>
      </RadioGroup>
    </div>
  );
}
