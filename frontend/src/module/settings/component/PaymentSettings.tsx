"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpiPayment } from "@/components/UpiPayment";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration } from "@/types";
import { UPI_ID_PATTERN } from "@/utils/upi";

export function PaymentSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const update = useUpdateAgencyConfigApi();
  const saved = config.businessConfig;
  const [upiId, setUpiId] = useState(saved.upiId ?? "");
  const [upiPayeeName, setUpiPayeeName] = useState(saved.upiPayeeName ?? "");

  const cleanUpiId = upiId.trim();
  const isUpiIdValid = cleanUpiId === "" || UPI_ID_PATTERN.test(cleanUpiId);

  function save() {
    if (!isUpiIdValid) {
      toast.error(t("Check the UPI ID. It looks like name@bank."));
      return;
    }
    update.mutate(
      { upiId: cleanUpiId || null, upiPayeeName: upiPayeeName.trim() || null },
      { onSuccess: () => toast.success(t("Settings saved.")) },
    );
  }

  return (
    <Card>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <p className="text-muted-foreground">
            {t("Customers scan a QR code and pay straight into your account. The app can't see if the payment went through.")}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="upi-id">{t("Your UPI ID")}</Label>
              <Input
                id="upi-id"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@bank"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={!isUpiIdValid || undefined}
                aria-describedby={isUpiIdValid ? undefined : "upi-id-hint"}
              />
              {!isUpiIdValid && (
                <p id="upi-id-hint" className="text-sm text-destructive">
                  {t("Check the UPI ID. It looks like name@bank.")}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="upi-name">{t("Name on the account (optional)")}</Label>
              <Input
                id="upi-name"
                value={upiPayeeName}
                maxLength={50}
                onChange={(e) => setUpiPayeeName(e.target.value)}
                placeholder={config.agency.name}
              />
            </div>
          </div>
          {cleanUpiId && isUpiIdValid && (
            <div className="max-w-xs space-y-3 rounded-xl border p-4">
              <UpiPayment upiId={cleanUpiId} payeeName={upiPayeeName.trim() || config.agency.name} />
              <p className="text-center text-sm text-muted-foreground">
                {t("Before you save, scan this with your phone and check that it shows your own account.")}
              </p>
            </div>
          )}
        </div>

        <Button className="h-11 max-sm:w-full" onClick={save} disabled={update.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
