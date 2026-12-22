"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import type { User } from "@/types";

export function PriceOverridesForm({ customer }: { customer: User }) {
  const { t } = useTranslation();
  const { data: agencyConfig, isLoading, refetch } = useAgencyConfigurationApi();
  const updateUser = useUpdateUserApi("consumer");
  const [prices, setPrices] = useState<Record<string, number>>(customer.cylinderPrices ?? {});

  if (!agencyConfig) return <SectionPending query={{ isLoading, refetch }} />;

  const defaults = agencyConfig.businessConfig.defaultCylinderPrices;
  // Prefilled with the agency's default price so the admin sees the actual
  // rate this customer pays today, not a blank/zero field.
  const displayValues = { ...defaults, ...prices };

  function handleSave() {
    // Only persist an explicit override where it actually differs from the
    // agency default — otherwise every customer freezes today's default
    // price forever instead of tracking future agency-wide changes.
    const overrides: Record<string, number> = {};
    for (const type of agencyConfig!.businessConfig.cylinderTypes) {
      const value = displayValues[type] ?? 0;
      if (value !== (defaults[type] ?? 0)) overrides[type] = value;
    }
    updateUser.mutate(
      { id: customer._id, cylinderPrices: overrides },
      { onSuccess: () => toast.success(t("Prices updated.")) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Cylinder Price Overrides")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t("Prefilled with the agency's default price — change a field to set a custom rate for this customer.")}
        </p>
        <CylinderQuantityFields
          cylinderTypes={agencyConfig.businessConfig.cylinderTypes}
          values={displayValues}
          onChange={setPrices}
          unitLabel="₹"
        />
        <Button onClick={handleSave} disabled={updateUser.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
