"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Choices } from "@/components/Choices";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

const METHODS = (["cash", "upi", "card"] as const).map((value) => ({ value, label: PAYMENT_METHOD_LABEL[value] }));

export interface KhataAmount {
  amount: number;
  note?: string;
  /** Only for a repayment. */
  method?: RepaymentMethod;
}

/** One amount for a customer's khata: udhar given, or a repayment and how it was paid. */
export function KhataAmountDialog({
  trigger,
  title,
  description,
  isRepayment,
  isPending,
  onSubmit,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  isRepayment?: boolean;
  isPending: boolean;
  /** Call `close` once it is saved, so nothing typed is lost when saving fails. */
  onSubmit: (values: KhataAmount, close: () => void) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<RepaymentMethod>("cash");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ amount: Number(amount), note: note.trim() || undefined, ...(isRepayment && { method }) }, () => {
      setAmount("");
      setNote("");
      setMethod("cash");
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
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
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          {isRepayment && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">{t("How did they pay?")}</legend>
              <Choices idPrefix="repayment" value={method} onChange={setMethod} options={METHODS} twoColumns />
            </fieldset>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="note">{t("Note")}</Label>
            <Input id="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isPending || !(Number(amount) > 0)}>
              {t("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
