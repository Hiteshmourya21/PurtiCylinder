"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration } from "@/types";
import { StepFrame } from "./StepFrame";

const COMMON_TYPES = ["5", "14.2", "19", "47.5"];

export function PricesStep({
  config,
  onNext,
}: {
  config: AgencyConfiguration["businessConfig"];
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const update = useUpdateAgencyConfigApi();
  const [types, setTypes] = useState(config.cylinderTypes);
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(config.defaultCylinderPrices).map(([type, price]) => [type, String(price || "")])),
  );
  const [shown] = useState(() =>
    [...new Set([...COMMON_TYPES, ...config.cylinderTypes])].sort((a, b) => Number(a) - Number(b)),
  );

  function handleSave() {
    if (types.length === 0) {
      toast.error(t("Choose at least one cylinder size."));
      return;
    }
    update.mutate(
      {
        cylinderTypes: shown.filter((type) => types.includes(type)),
        // A price of a size that is not sold any more stays: old settings aren't lost.
        defaultCylinderPrices: {
          ...config.defaultCylinderPrices,
          ...Object.fromEntries(types.map((type) => [type, Number(prices[type])])),
        },
      },
      { onSuccess: onNext },
    );
  }

  return (
    <StepFrame
      title={t("Which cylinders do you sell?")}
      description={t("Tick the sizes and write your usual price. You can give one customer another price later.")}
      onSave={handleSave}
      isPending={update.isPending}
      onNext={onNext}
      nextLabel={t("Skip for now")}
    >
      <ul className="divide-y rounded-lg border">
        {shown.map((type) => {
          const isSold = types.includes(type);
          return (
            <li key={type} className="flex min-h-14 items-center gap-3 px-3 py-2">
              <Checkbox
                id={`sold-${type}`}
                checked={isSold}
                onCheckedChange={(checked) =>
                  setTypes(checked ? [...types, type] : types.filter((other) => other !== type))
                }
              />
              <label htmlFor={`sold-${type}`} className="flex-1 py-2 font-medium">
                {type} kg
              </label>
              {isSold && (
                <div className="flex items-center gap-2">
                  <span aria-hidden>₹</span>
                  <Input
                    aria-label={t("Price of {{type}} kg", { type })}
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step="0.01"
                    required
                    className="w-28"
                    value={prices[type] ?? ""}
                    onChange={(e) => setPrices({ ...prices, [type]: e.target.value })}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </StepFrame>
  );
}
