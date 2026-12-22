"use client";

import { useState } from "react";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useManualAdjustmentApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Warehouse } from "@/types";
import { formatCylinderMap } from "@/utils/format";
import { hasStock } from "../hooks/useSetupProgress";
import { StepFrame } from "./StepFrame";

interface Props {
  warehouse: Warehouse;
  cylinderTypes: string[];
  onNext: () => void;
}

/** What is in the warehouse every agency starts with. Once counted, changes belong to Stock. */
export function StockStep({ warehouse, cylinderTypes, onNext }: Props) {
  const { t } = useTranslation();
  if (!hasStock(warehouse)) return <OpeningStock warehouse={warehouse} cylinderTypes={cylinderTypes} onNext={onNext} />;
  return (
    <StepFrame title={warehouse.name} description={t("Your warehouse is ready.")} onNext={onNext} nextLabel={t("Next")}>
      <dl className="space-y-1">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{t("Filled")}</dt>
          <dd className="font-medium">{formatCylinderMap(warehouse.filledStock)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{t("Empty")}</dt>
          <dd className="font-medium">{formatCylinderMap(warehouse.emptyStock)}</dd>
        </div>
      </dl>
    </StepFrame>
  );
}

function OpeningStock({ warehouse, cylinderTypes, onNext }: Props) {
  const { t } = useTranslation();
  const adjust = useManualAdjustmentApi();
  const [filled, setFilled] = useState<Record<string, number>>({});
  const [empty, setEmpty] = useState<Record<string, number>>({});
  const isBlank = ![...Object.values(filled), ...Object.values(empty)].some((count) => count > 0);

  return (
    <StepFrame
      title={t("How many cylinders are in {{name}} now?", { name: warehouse.name })}
      description={t("Count them once. After this the app keeps the count.")}
      onSave={
        isBlank
          ? undefined
          : () =>
              adjust.mutate({ warehouseId: warehouse._id, filled, empty, note: "Opening stock" }, { onSuccess: onNext })
      }
      isPending={adjust.isPending}
      onNext={onNext}
      nextLabel={t("Skip for now")}
    >
      <fieldset className="space-y-2">
        <legend className="font-medium">{t("Filled")}</legend>
        <CylinderQuantityFields cylinderTypes={cylinderTypes} values={filled} onChange={setFilled} idPrefix="filled" />
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="font-medium">{t("Empty")}</legend>
        <CylinderQuantityFields cylinderTypes={cylinderTypes} values={empty} onChange={setEmpty} idPrefix="empty" />
      </fieldset>
    </StepFrame>
  );
}
