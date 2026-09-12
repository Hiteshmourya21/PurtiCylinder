"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import type { User } from "@/types";

export function PriceOverridesForm({ customer }: { customer: User }) {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const updateUser = useUpdateUserApi("consumer");
  const [prices, setPrices] = useState<Record<string, number>>(customer.cylinderPrices ?? {});

  if (!agencyConfig) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Cylinder Price Overrides")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t("Leave a field at 0 to use the agency's default price for that cylinder type.")}
        </p>
        <CylinderQuantityFields
          cylinderTypes={agencyConfig.businessConfig.cylinderTypes}
          values={prices}
          onChange={setPrices}
          unitLabel="₹"
        />
        <Button
          onClick={() =>
            updateUser.mutate(
              { id: customer._id, cylinderPrices: prices },
              { onSuccess: () => toast.success(t("Prices updated.")) },
            )
          }
          disabled={updateUser.isPending}
        >
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
