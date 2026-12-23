"use client";

import { useState } from "react";
import Link from "next/link";
import { Choices } from "@/components/Choices";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useLedgerStatementApi } from "@/hooks/api/ledger/useLedgerApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order, OrderSettlement } from "@/types";
import { formatMoney, refId, refName } from "@/utils/format";

type RestChoice = "later" | "now";

const METHODS: { value: OrderSettlement["method"]; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
];

/**
 * What happens to the money still owed when an order closes: paid now, moved
 * to udhar, or some of each. The backend's settleDue does the same sums.
 * `creditBack` is what closing gives back to the customer's khata.
 */
export function useRestSettlement(order: Order, due: number, { creditBack = 0, enabled = true } = {}) {
  const [choice, setChoice] = useState<RestChoice>("later");
  const [typedAmount, setTypedAmount] = useState<string | null>(null);
  const [method, setMethod] = useState<OrderSettlement["method"]>("cash");
  const [receiptNumber, setReceiptNumber] = useState("");
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const { data: ledger } = useLedgerStatementApi(enabled ? (refId(order.consumer) ?? undefined) : undefined);

  const paysNow = due > 0 && choice === "now";
  const amount = typedAmount === null ? due : Number(typedAmount);
  const amountIsValid = amount > 0 && amount <= due;
  const paid = paysNow && amountIsValid ? amount : 0;
  const rest = Math.round((due - paid) * 100) / 100;
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const limit = hasUdhar ? (ledger?.udharLimit ?? null) : null;
  const balanceAfter = (ledger?.currentBalance ?? 0) - creditBack + (hasUdhar ? rest : 0);

  return {
    order,
    due,
    choice,
    setChoice,
    method,
    setMethod,
    receiptNumber,
    setReceiptNumber,
    amountText: typedAmount ?? String(due),
    setTypedAmount,
    amountIsValid,
    paysNow,
    rest,
    hasUdhar,
    limit,
    overLimit: limit !== null && balanceAfter > limit,
    amountIsWrong: paysNow && !amountIsValid,
    settlement: paid > 0 ? { amount: paid, method, receiptNumber: receiptNumber.trim() || undefined } : undefined,
  };
}

/** The button names the amount: on a phone the note above it can be out of sight. */
export function CompleteOrderLabel({ state }: { state: ReturnType<typeof useRestSettlement> }) {
  const { t } = useTranslation();
  if (state.rest <= 0 || !state.hasUdhar || state.amountIsWrong || state.overLimit) return t("Complete order");
  return t("Complete, {{amount}} to udhar", { amount: formatMoney(state.rest) });
}

export function RestSettlement({ state }: { state: ReturnType<typeof useRestSettlement> }) {
  const { t } = useTranslation();
  const { order, due, rest, hasUdhar } = state;
  const customerHref = `/admin/customers/${refId(order.consumer)}`;
  const values = { amount: formatMoney(rest), name: refName(order.consumer) };

  return (
    <div className="space-y-3">
      {due > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">
            {t("{{amount}} is still to be paid. What should happen to it?", { amount: formatMoney(due) })}
          </legend>
          <Choices
            idPrefix={`rest-${order._id}`}
            value={state.choice}
            onChange={state.setChoice}
            options={[
              { value: "later", label: hasUdhar ? "Move it to udhar" : "Leave it unpaid on this order" },
              { value: "now", label: "The customer has paid now" },
            ]}
          />
        </fieldset>
      )}

      {state.paysNow && (
        <div className="space-y-3 rounded-lg border p-3">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t("How did they pay?")}</legend>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={state.method === value}
                  onClick={() => state.setMethod(value)}
                  className="min-h-11 rounded-lg border bg-card px-2 aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold"
                >
                  {t(label)}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rest-amount">{t("Amount")} (₹)</Label>
              <Input
                id="rest-amount"
                type="number"
                inputMode="decimal"
                min={0}
                max={due}
                step="any"
                value={state.amountText}
                onChange={(e) => state.setTypedAmount(e.target.value)}
                aria-invalid={!state.amountIsValid || undefined}
                aria-describedby={state.amountIsValid ? undefined : "rest-amount-hint"}
              />
              {!state.amountIsValid && (
                <p id="rest-amount-hint" className="text-sm text-destructive">
                  {t("Enter an amount from ₹1 to {{due}}.", { due: formatMoney(due) })}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rest-receipt">{t("Receipt number (optional)")}</Label>
              <Input
                id="rest-receipt"
                maxLength={100}
                value={state.receiptNumber}
                onChange={(e) => state.setReceiptNumber(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      {rest > 0 && !state.amountIsWrong && !state.overLimit && (
        <p className="rounded-md border border-warn/30 bg-warn-bg p-3 text-sm text-warn" role="status">
          {hasUdhar
            ? t(
                "{{amount}} will move to {{name}}'s udhar. To clear it later, record a repayment on the customer's page.",
                values,
              )
            : t("{{amount}} will stay unpaid on this order.", values)}{" "}
          {hasUdhar && (
            <Link href={customerHref} className="font-medium underline">
              {t("View customer")}
            </Link>
          )}
        </p>
      )}
      {state.overLimit && !state.amountIsWrong && (
        <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {t("This takes the customer over their udhar limit of {{limit}}. Take a payment now, or raise the limit first.", {
            limit: formatMoney(state.limit ?? 0),
          })}{" "}
          <Link href={customerHref} className="font-medium underline">
            {t("View customer")}
          </Link>
        </p>
      )}
    </div>
  );
}
