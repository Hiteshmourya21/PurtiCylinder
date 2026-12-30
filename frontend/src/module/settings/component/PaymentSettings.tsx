"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [defaultUdharLimit, setDefaultUdharLimit] = useState(saved.defaultUdharLimit);
  const [upiId, setUpiId] = useState(saved.upiId ?? "");
  const [upiPayeeName, setUpiPayeeName] = useState(saved.upiPayeeName ?? "");

  const hasUdhar = config.features.udharManagement ?? true;
  const cleanUpiId = upiId.trim();
  const isUpiIdValid = cleanUpiId === "" || UPI_ID_PATTERN.test(cleanUpiId);

  function save() {
    if (!isUpiIdValid) {
      toast.error(t("Check the UPI ID. It looks like name@bank."));
      return;
    }
    update.mutate(
      { defaultUdharLimit, upiId: cleanUpiId || null, upiPayeeName: upiPayeeName.trim() || null },
      { onSuccess: () => toast.success(t("Settings saved.")) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Udhar and UPI")}</CardTitle>
        <CardDescription>{t("How customers pay you.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {hasUdhar && (
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="default-udhar">{t("Default udhar limit for new customers")}</Label>
            <Input
              id="default-udhar"
              type="number"
              min={0}
              value={defaultUdharLimit}
              onChange={(e) => setDefaultUdharLimit(Number(e.target.value) || 0)}
            />
          </div>
        )}

        <fieldset className="space-y-3">
          <legend className="font-medium">{t("Collect payments by UPI")}</legend>
          <p className="text-sm text-muted-foreground">
            {t("Agents and customers see a QR code that pays straight into your account. CylinderKhata charges nothing and can't see if a payment went through.")}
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
        </fieldset>

        <Button className="h-11 max-sm:w-full" onClick={save} disabled={update.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
