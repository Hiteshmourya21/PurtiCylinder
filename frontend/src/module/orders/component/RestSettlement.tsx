"use client";

import { useState } from "react";
import Link from "next/link";
import { Choices } from "@/components/Choices";
import { PaymentSplit } from "@/components/PaymentSplit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useLedgerStatementApi } from "@/hooks/api/ledger/useLedgerApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Order } from "@/types";
import { formatMoney, refId, refName } from "@/utils/format";
import { hasNegative, NOTHING_PAID, paymentsOf, splitRest, toPaisa, totalOf, type SplitAmounts } from "@/utils/paymentSplit";

type RestChoice = "later" | "now";

/**
 * What happens to the money still owed when an order closes: paid now, moved
 * to udhar, or some of each. The backend's settleDue does the same sums.
 * `creditBack` is what closing gives back to the customer's khata.
 */
export function useRestSettlement(order: Order, due: number, { creditBack = 0, enabled = true } = {}) {
  const [choice, setChoice] = useState<RestChoice>("later");
  // Null until something is typed: then all of it is cash, the usual case.
  const [typed, setTyped] = useState<SplitAmounts | null>(null);
  const [receiptNumber, setReceiptNumber] = useState("");
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const { data: ledger } = useLedgerStatementApi(enabled ? (refId(order.consumer) ?? undefined) : undefined);

  const paysNow = due > 0 && choice === "now";
  const amounts = typed ?? { ...NOTHING_PAID, cash: String(due) };
  const total = totalOf(amounts);
  const amountIsValid = total > 0 && total <= due && !hasNegative(amounts);
  const paid = paysNow && amountIsValid ? total : 0;
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const limit = hasUdhar ? (ledger?.udharLimit ?? null) : null;
  const balance = toPaisa((ledger?.currentBalance ?? 0) - creditBack);
  const { fromAdvance, toUdhar, unpaid } = splitRest(due - paid, Math.max(0, -balance), hasUdhar);
  const balanceAfter = toPaisa(balance + fromAdvance + toUdhar);

  return {
    order,
    due,
    choice,
    setChoice,
    amounts,
    setAmounts: setTyped,
    receiptNumber,
    setReceiptNumber,
    paysNow,
    fromAdvance,
    toUdhar,
    unpaid,
    hasUdhar,
    limit,
    // Only an order that changes the khata has something to say about it.
    advanceAfter: ledger && (creditBack > 0 || fromAdvance > 0) ? Math.max(0, -balanceAfter) : 0,
    overLimit: limit !== null && balanceAfter > limit,
    amountIsWrong: paysNow && !amountIsValid,
    settlements: paid > 0 ? paymentsOf(amounts, receiptNumber) : undefined,
  };
}

/** The button names the amount: on a phone the note above it can be out of sight. */
export function CompleteOrderLabel({ state }: { state: ReturnType<typeof useRestSettlement> }) {
  const { t } = useTranslation();
  if (state.toUdhar <= 0 || state.amountIsWrong || state.overLimit) return t("Complete order");
  return t("Complete, {{amount}} to udhar", { amount: formatMoney(state.toUdhar) });
}

export function RestSettlement({ state }: { state: ReturnType<typeof useRestSettlement> }) {
  const { t } = useTranslation();
  const { order, due, fromAdvance, toUdhar, unpaid, hasUdhar } = state;
  const customerHref = `/admin/customers/${refId(order.consumer)}`;
  const name = refName(order.consumer);
  const isClear = !state.amountIsWrong && !state.overLimit;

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
            <PaymentSplit idPrefix="rest-pay" amounts={state.amounts} onChange={state.setAmounts} expected={due} max={due} />
            {totalOf(state.amounts) === 0 && (
              <p className="mt-2 text-sm text-destructive">{t("Enter an amount above ₹0.")}</p>
            )}
          </fieldset>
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
      )}

      {fromAdvance > 0 && isClear && (
        <p className="rounded-md bg-good-bg p-3 text-sm text-good" role="status">
          {t("{{amount}} comes from what {{name}} paid ahead.", { amount: formatMoney(fromAdvance), name })}
        </p>
      )}
      {(toUdhar > 0 || unpaid > 0) && isClear && (
        <p className="rounded-md border border-warn/30 bg-warn-bg p-3 text-sm text-warn" role="status">
          {hasUdhar
            ? t(
                "{{amount}} will move to {{name}}'s udhar. To clear it later, record a repayment on the customer's page.",
                { amount: formatMoney(toUdhar), name },
              )
            : t("{{amount}} will stay unpaid on this order.", { amount: formatMoney(unpaid) })}{" "}
          {hasUdhar && (
            <Link href={customerHref} className="font-medium underline">
              {t("View customer")}
            </Link>
          )}
        </p>
      )}
      {state.advanceAfter > 0 && isClear && (
        <p className="rounded-md bg-good-bg p-3 text-sm text-good" role="status">
          {t("{{name}} will then have {{amount}} paid ahead. The next order uses it before any udhar.", {
            amount: formatMoney(state.advanceAfter),
            name,
          })}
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
