"use client";

import { QRCodeSVG } from "qrcode.react";
import { Copy, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration } from "@/types";
import { formatMoney } from "@/utils/format";
import { upiPayLink } from "@/utils/upi";

// A QR to scan and, on the payer's own phone, a button that opens their UPI
// app. Nothing tells us whether the payment went through: someone still has to
// record it.
export function UpiPayment({
  upiId,
  payeeName,
  amount,
  note,
  onPayersPhone = false,
}: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
  // The person looking at this is the one paying, so they can't scan it.
  onPayersPhone?: boolean;
}) {
  const { t } = useTranslation();
  const link = upiPayLink({ upiId, payeeName, amount, note });

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(upiId);
      toast.success(t("UPI ID copied."));
    } catch {
      toast.error(t("Could not copy. Type the UPI ID by hand."));
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {/* Always black on white: many scanners can't read an inverted code. */}
      <div className="rounded-xl border bg-white p-3">
        <QRCodeSVG value={link} size={184} level="M" marginSize={2} title={t("UPI payment QR code")} />
      </div>
      <div>
        {!!amount && <p className="font-heading text-2xl font-bold tabular-nums">{formatMoney(amount)}</p>}
        <p className="font-medium">{payeeName}</p>
        <p className="break-all text-sm text-muted-foreground">{upiId}</p>
      </div>
      {onPayersPhone && (
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {/* A new tab, so the Android shell passes the link to the phone. */}
          <Button asChild className="h-12 text-base md:hidden">
            <a href={link} target="_blank" rel="noopener noreferrer">
              <Smartphone className="mr-1 h-4 w-4" /> {t("Pay with a UPI app")}
            </a>
          </Button>
          <Button type="button" variant="outline" className="h-12 text-base" onClick={copyUpiId}>
            <Copy className="mr-1 h-4 w-4" /> {t("Copy UPI ID")}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Null until the owner has added a UPI ID in Settings. */
export function upiAccountOf(config: AgencyConfiguration | undefined): { upiId: string; payeeName: string } | null {
  const upiId = config?.businessConfig.upiId;
  if (!config || !upiId) return null;
  return { upiId, payeeName: config.businessConfig.upiPayeeName || config.agency.name };
}
