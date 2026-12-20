"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useGiveUdharApi, useRecordRepaymentApi } from "@/hooks/api/ledger/useLedgerApi";

function AmountDialog({
  triggerLabel,
  title,
  onSubmit,
  isPending,
}: {
  triggerLabel: string;
  title: string;
  onSubmit: (amount: number, note: string) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  function handleSubmit() {
    const parsed = Number(amount);
    if (!parsed || parsed <= 0) {
      toast.error(t("Enter an amount greater than zero."));
      return;
    }
    onSubmit(parsed, note);
    setAmount("");
    setNote("");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{t(triggerLabel)}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(title)}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="amount">{t("Amount")}</Label>
            <Input id="amount" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note">{t("Note")}</Label>
            <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={isPending}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function UdharActions({ customerId }: { customerId: string }) {
  const { t } = useTranslation();
  const giveUdhar = useGiveUdharApi(customerId);
  const recordRepayment = useRecordRepaymentApi(customerId);

  return (
    <div className="flex flex-wrap gap-2">
      <AmountDialog
        triggerLabel="Give Udhar"
        title="Give udhar to this customer"
        isPending={giveUdhar.isPending}
        onSubmit={(amount, note) =>
          giveUdhar.mutate({ amount, note }, { onSuccess: () => toast.success(t("Udhar recorded.")) })
        }
      />
      <AmountDialog
        triggerLabel="Record Repayment"
        title="Record a repayment"
        isPending={recordRepayment.isPending}
        onSubmit={(amount, note) =>
          recordRepayment.mutate({ amount, note }, { onSuccess: () => toast.success(t("Repayment recorded.")) })
        }
      />
    </div>
  );
}
