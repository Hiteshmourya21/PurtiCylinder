"use client";

import { useState } from "react";
import { UpiPayment } from "@/components/UpiPayment";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration } from "@/types";
import { UPI_ID_PATTERN } from "@/utils/upi";
import { StepFrame } from "./StepFrame";

export function UpiStep({
  config,
  agencyName,
  onNext,
}: {
  config: AgencyConfiguration["businessConfig"];
  agencyName: string;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  const update = useUpdateAgencyConfigApi();
  const [upiId, setUpiId] = useState(config.upiId ?? "");
  const [showsError, setShowsError] = useState(false);
  const clean = upiId.trim();
  const isValid = UPI_ID_PATTERN.test(clean);

  return (
    <StepFrame
      title={t("Collect payments by UPI")}
      description={t("Agents show your QR at the door, and the money comes straight to your account.")}
      onSave={() => {
        if (isValid) update.mutate({ upiId: clean }, { onSuccess: onNext });
        else setShowsError(true);
      }}
      isPending={update.isPending}
      onNext={onNext}
      nextLabel={t("Skip for now")}
    >
      <div className="space-y-1.5">
        <Label htmlFor="setup-upi">{t("Your UPI ID")}</Label>
        <Input
          id="setup-upi"
          inputMode="email"
          autoCapitalize="none"
          autoComplete="off"
          placeholder="name@bank"
          aria-invalid={showsError && !isValid}
          aria-describedby="setup-upi-hint"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
        />
        <p id="setup-upi-hint" className={showsError && !isValid ? "text-destructive" : "text-muted-foreground"}>
          {showsError && !isValid
            ? t("Check the UPI ID. It looks like name@bank.")
            : t("Scan the QR with your own phone before you save. It must show your name.")}
        </p>
      </div>
      {isValid && <UpiPayment upiId={clean} payeeName={config.upiPayeeName || agencyName} />}
    </StepFrame>
  );
}
