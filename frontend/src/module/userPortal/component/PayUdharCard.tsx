"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpiPayment } from "@/components/UpiPayment";
import { useTranslation } from "@/hooks/utilities/useTranslation";

export function PayUdharCard({ upiId, payeeName, balance }: { upiId: string; payeeName: string; balance: number }) {
  const { t } = useTranslation();
  // Null until typed, so it follows the balance when a payment is recorded.
  const [typed, setTyped] = useState<string | null>(null);
  const amount = typed === null ? balance : Number(typed) || 0;
  const isValid = amount > 0 && amount <= balance;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Pay by UPI")}</CardTitle>
        <CardDescription>
          {t("Your balance here changes only after your agency records the payment. Show them your payment receipt.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="mx-auto max-w-xs space-y-1.5">
          <Label htmlFor="upi-amount">{t("Amount")} (₹)</Label>
          <Input
            id="upi-amount"
            type="number"
            inputMode="decimal"
            min={1}
            max={balance}
            step="any"
            value={typed ?? balance}
            onChange={(e) => setTyped(e.target.value)}
            aria-invalid={!isValid || undefined}
            aria-describedby={isValid ? undefined : "upi-amount-hint"}
          />
          {!isValid && (
            <p id="upi-amount-hint" className="text-sm text-destructive">
              {t("Enter an amount up to your balance.")}
            </p>
          )}
        </div>
        {isValid && (
          <UpiPayment upiId={upiId} payeeName={payeeName} amount={amount} note="Udhar payment" onPayersPhone />
        )}
      </CardContent>
    </Card>
  );
}
