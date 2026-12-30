"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration } from "@/types";

export function CylinderSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const update = useUpdateAgencyConfigApi();
  const saved = config.businessConfig;
  const [cylinderTypesInput, setCylinderTypesInput] = useState(saved.cylinderTypes.join(", "));
  const [defaultPrices, setDefaultPrices] = useState(saved.defaultCylinderPrices);

  const cylinderTypes = cylinderTypesInput
    .split(",")
    .map((type) => type.trim())
    .filter(Boolean);

  function save() {
    update.mutate({ cylinderTypes, defaultCylinderPrices: defaultPrices }, { onSuccess: () => toast.success(t("Settings saved.")) });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Cylinders and prices")}</CardTitle>
        <CardDescription>{t("The sizes you sell and what they cost. A customer can have their own price on their page.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-1.5">
          <Label htmlFor="cylinder-types">{t("Cylinder types (kg, comma-separated)")}</Label>
          <Input
            id="cylinder-types"
            value={cylinderTypesInput}
            onChange={(e) => setCylinderTypesInput(e.target.value)}
            placeholder="14.2, 19, 5"
          />
        </div>

        <div className="space-y-1.5">
          <Label>{t("Default price per cylinder type")}</Label>
          <CylinderQuantityFields
            cylinderTypes={cylinderTypes}
            values={defaultPrices}
            onChange={setDefaultPrices}
            unitLabel="₹"
          />
        </div>

        <Button className="h-11 max-sm:w-full" onClick={save} disabled={update.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
