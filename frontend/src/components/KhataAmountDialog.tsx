"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Choices } from "@/components/Choices";
import { UpiPayment, type upiAccountOf } from "@/components/UpiPayment";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAYMENT_METHOD_LABEL } from "@/constant/paymentMethod";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { RepaymentMethod } from "@/types";
import { formatMoney } from "@/utils/format";

const METHODS = (["cash", "upi", "card"] as const).map((value) => ({ value, label: PAYMENT_METHOD_LABEL[value] }));

export interface KhataAmount {
  amount: number;
  note?: string;
  /** Only for a repayment. */
  method?: RepaymentMethod;
}

/** One amount for a customer's khata, and for a repayment how it was paid. */
export function KhataAmountForm({
  isRepayment,
  isPending,
  max,
  upi,
  onSubmit,
}: {
  isRepayment?: boolean;
  isPending: boolean;
  /** The most that can be entered. It is filled in at the start, the usual case. */
  max?: number;
  /** Shows a QR when the customer pays by UPI. */
  upi?: ReturnType<typeof upiAccountOf>;
  onSubmit: (values: KhataAmount) => void;
}) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState(max ? String(max) : "");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<RepaymentMethod>("cash");
  const value = Number(amount);
  const isTooMuch = max !== undefined && value > max;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ amount: value, note: note.trim() || undefined, ...(isRepayment && { method }) });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="amount">{t("Amount")} (₹)</Label>
        <Input
          id="amount"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="0.01"
          required
          aria-invalid={isTooMuch}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        {isTooMuch && (
          <p role="alert" className="text-sm text-destructive">
            {t("The customer owes {{amount}}.", { amount: formatMoney(max) })}
          </p>
        )}
      </div>
      {isRepayment && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">{t("How did they pay?")}</legend>
          <Choices idPrefix="repayment" value={method} onChange={setMethod} options={METHODS} twoColumns />
        </fieldset>
      )}
      {upi && method === "upi" && value > 0 && !isTooMuch && <UpiPayment {...upi} amount={value} />}
      <div className="space-y-1.5">
        <Label htmlFor="note">{t("Note")}</Label>
        <Input id="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <DialogFooter>
        <Button type="submit" disabled={isPending || !(value > 0) || isTooMuch}>
          {t("Save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function KhataAmountDialog({
  trigger,
  title,
  onSubmit,
  ...form
}: {
  trigger: ReactNode;
  title: string;
  isRepayment?: boolean;
  isPending: boolean;
  /** Call `close` once it is saved, so nothing typed is lost when saving fails. */
  onSubmit: (values: KhataAmount, close: () => void) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <KhataAmountForm {...form} onSubmit={(values) => onSubmit(values, () => setOpen(false))} />
      </DialogContent>
    </Dialog>
  );
}
