"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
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
import { useSettleHandoverApi } from "@/hooks/api/dayClose/useDayCloseApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { DayCloseAgent } from "@/types";
import { formatMoney } from "@/utils/format";
import { cashDifference } from "../util/cash";
import { CashMatchNote } from "./CashMatch";

/** The agent gives their cash to the agency. Usually one look and one tap. */
export function SettleDialog({ row }: { row: DayCloseAgent }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>{t("Collect {{amount}}", { amount: formatMoney(row.cash) })}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Collect cash from {{name}}", { name: row.agent.name })}</DialogTitle>
          <DialogDescription>
            {t("The app says {{amount}}. Change it only if you got a different amount.", { amount: formatMoney(row.cash) })}
          </DialogDescription>
        </DialogHeader>
        {/* Unmounted with the dialog, so each opening starts from the latest amount. */}
        <SettleForm row={row} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SettleForm({ row, onDone }: { row: DayCloseAgent; onDone: () => void }) {
  const { t } = useTranslation();
  const settle = useSettleHandoverApi();
  const { waiting } = row;
  // The agent said they give a different amount than they hold, for example after paying for fuel.
  const declared = waiting && waiting.declaredCash !== waiting.expectedCash ? waiting.declaredCash : null;
  const [amount, setAmount] = useState(String(declared ?? row.cash));
  const [reason, setReason] = useState("");
  const received = Number(amount);
  const isValid = amount.trim() !== "" && received >= 0;
  const differs = isValid && cashDifference(received, row.cash) !== 0;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    settle.mutate(
      {
        agentId: row.agent._id,
        expectedCash: row.cash,
        receivedCash: received,
        ...(differs ? { reason: reason.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.success(t("{{amount}} collected from {{name}}.", { amount: formatMoney(received), name: row.agent.name }));
          onDone();
        },
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="received-cash">{t("Cash you got")} (₹)</Label>
        <Input
          id="received-cash"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          required
          className="h-12 text-xl font-bold tabular-nums"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </div>
      {isValid && <CashMatchNote counted={received} expected={row.cash} />}
      {differs && (
        <div className="space-y-1.5">
          <Label htmlFor="difference-reason">{t("Reason for the difference")}</Label>
          <Input
            id="difference-reason"
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t("For example: paid for fuel")}
          />
        </div>
      )}
      <DialogFooter>
        <Button type="submit" size="lg" disabled={settle.isPending || !isValid || (differs && !reason.trim())}>
          {t("Collect {{amount}}", { amount: formatMoney(isValid ? received : 0) })}
        </Button>
      </DialogFooter>
    </form>
  );
}
