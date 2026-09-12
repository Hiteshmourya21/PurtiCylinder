"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUpdateUserApi } from "@/hooks/api/users/useUsersApi";
import { formatMoney } from "@/utils/format";
import type { User } from "@/types";

// Alerts on crossing this limit (to both admin and the customer) are fired
// server-side the moment a delivery pushes the balance over it; the limit
// itself only ever blocks an *order* from being marked complete (see
// backend.md §8-9) — never the delivery itself.
export function UdharLimitForm({ customer }: { customer: User }) {
  const { t } = useTranslation();
  const updateUser = useUpdateUserApi("consumer");
  const [limit, setLimit] = useState<string>(customer.udharLimit != null ? String(customer.udharLimit) : "");

  const overLimit =
    customer.udharLimit != null && (customer.udharBalanceCache ?? 0) > customer.udharLimit;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Udhar Limit")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t("Orders for this customer can't be marked complete once their udhar balance crosses this limit, until it's raised or repaid.")}
        </p>
        {overLimit && (
          <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
            {t("Current balance {{balance}} is already over this limit.", {
              balance: formatMoney(customer.udharBalanceCache ?? 0),
            })}
          </p>
        )}
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="udhar-limit">{t("Limit")}</Label>
          <Input
            id="udhar-limit"
            type="number"
            min={0}
            placeholder={t("No limit")}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </div>
        <Button
          onClick={() => {
            if (limit === "" || Number.isNaN(Number(limit))) {
              toast.error(t("Enter a valid limit amount."));
              return;
            }
            updateUser.mutate(
              { id: customer._id, udharLimit: Number(limit) },
              { onSuccess: () => toast.success(t("Udhar limit updated.")) },
            );
          }}
          disabled={updateUser.isPending}
        >
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
