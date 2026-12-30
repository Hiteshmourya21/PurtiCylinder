"use client";

import { useState } from "react";
import { PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { Choices } from "@/components/Choices";
import { PaymentSplit } from "@/components/PaymentSplit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UpiPayment, upiAccountOf } from "@/components/UpiPayment";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryCompleteOrderApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  CLOSED_SHORT_REASON_LABELS,
  deliveredSoFar,
  previewPartialBill,
  stillToDeliver,
  totalCylinders,
} from "@/module/orders/util/partialOrder";
import type { ClosedShortReason, Order } from "@/types";
import { formatCylinderMap, formatMoney } from "@/utils/format";
import { amountOf, hasNegative, NOTHING_PAID, paymentsOf, splitRest, toPaisa, totalOf } from "@/utils/paymentSplit";

/** The agent closes a delivered or part-delivered order, or asks to. Nothing when the agency keeps that to itself. */
export function CompleteMyOrder({ order }: { order: Order }) {
  const { t } = useTranslation();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const mode = agencyConfig?.businessConfig.agentCompleteMode ?? "off";
  if (mode === "off" || !["delivered", "partial-delivery"].includes(order.status)) return null;

  if (order.completionRequest?.status === "pending") {
    return (
      <p className="rounded-lg bg-muted p-3 text-sm" role="status">
        {t("You asked your agency to complete this order. Nothing more to do.")}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {order.completionRequest?.status === "rejected" && (
        <p className="text-sm text-destructive">{t("Your agency did not complete this order yet. You can ask again.")}</p>
      )}
      <CompleteDialog order={order} needsApproval={mode === "approval"} />
    </div>
  );
}

function CompleteDialog({ order, needsApproval }: { order: Order; needsApproval: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ClosedShortReason>("customer_does_not_need");
  const [choice, setChoice] = useState<"later" | "now">("later");
  const [amounts, setAmounts] = useState(NOTHING_PAID);
  const [receiptNumber, setReceiptNumber] = useState("");
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const complete = useDeliveryCompleteOrderApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const upi = upiAccountOf(agencyConfig);

  const isShort = order.status === "partial-delivery";
  const partialBill = isShort ? previewPartialBill(order) : null;
  const bill = isShort ? partialBill?.total : order.totalAmount;
  const due = toPaisa(isShort ? (partialBill?.stillDue ?? 0) : order.amountRemaining);
  const creditBack = isShort ? (partialBill?.creditBack ?? 0) : 0;
  const left = stillToDeliver(order);

  const paysNow = due > 0 && choice === "now";
  const paid = paysNow ? totalOf(amounts) : 0;
  const amountWrong = paysNow && (paid <= 0 || paid > due || hasNegative(amounts));
  const { fromAdvance, toUdhar, unpaid } = splitRest(due - paid, order.customerAdvance ?? 0, hasUdhar);

  function submit() {
    complete.mutate(
      {
        orderId: order._id,
        reason: isShort ? reason : undefined,
        settlements: paid > 0 ? paymentsOf(amounts, receiptNumber) : undefined,
      },
      {
        onSuccess: () => {
          toast.success(needsApproval ? t("Request sent to your agency.") : t("Order completed."));
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={isShort && !order.restNotNeeded ? "outline" : "default"} className="h-12 w-full text-base">
          <PackageCheck className="mr-1 h-5 w-5" />
          {needsApproval
            ? t("Ask to complete the order")
            : isShort
              ? t("Complete with {{count}} delivered", { count: totalCylinders(deliveredSoFar(order)) })
              : t("Complete order")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t("Complete order")} #{order._id.slice(-6).toUpperCase()}
          </DialogTitle>
        </DialogHeader>

        <dl className="space-y-1.5 rounded-xl border bg-card p-4 text-sm">
          <Row label={t("Delivered")} value={formatCylinderMap(deliveredSoFar(order))} />
          {isShort && <Row label={t("Not delivered")} value={formatCylinderMap(left)} />}
          {bill !== undefined && <Row label={t("Bill now")} value={formatMoney(bill)} />}
          <Row label={t("Already recorded")} value={formatMoney(order.amountCollected)} />
          {creditBack > 0 && <Row label={t("Credited to customer's khata")} value={formatMoney(creditBack)} />}
          {due > 0 && <Row label={t("Still to be paid")} value={formatMoney(due)} />}
        </dl>

        {isShort && !partialBill && (
          <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {t("This older order has no price per cylinder, so its bill cannot be recalculated.")}
          </p>
        )}

        {isShort && (
          <>
            <fieldset>
              <legend className="mb-2 font-semibold">{t("Why is the rest not being delivered?")}</legend>
              <Choices
                idPrefix="close-reason"
                value={reason}
                onChange={setReason}
                options={Object.entries(CLOSED_SHORT_REASON_LABELS).map(([value, label]) => ({
                  value: value as ClosedShortReason,
                  label,
                }))}
              />
            </fieldset>
            <p className="rounded-lg bg-muted p-3 text-sm">
              {t("Cylinders you did not give stay on your truck. Use them for another order, or return them on My Truck.")}
            </p>
          </>
        )}

        {due > 0 && (
          <fieldset>
            <legend className="mb-2 font-semibold">
              {t("{{amount}} is still to be paid. What should happen to it?", { amount: formatMoney(due) })}
            </legend>
            <Choices
              idPrefix="close-rest"
              value={choice}
              onChange={setChoice}
              options={[
                {
                  value: "later",
                  label: needsApproval
                    ? "Not paid now, my agency decides"
                    : hasUdhar
                      ? "Move it to udhar"
                      : "Leave it unpaid on this order",
                },
                { value: "now", label: "The customer has paid now" },
              ]}
            />
          </fieldset>
        )}

        {paysNow && (
          <>
            <PaymentSplit idPrefix="close-pay" amounts={amounts} onChange={setAmounts} expected={due} max={due} />
            <div className="space-y-1.5">
              <Label htmlFor="close-receipt">{t("Receipt number (optional)")}</Label>
              <Input
                id="close-receipt"
                maxLength={100}
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
              />
            </div>
            {upi && amountOf(amounts, "upi") > 0 && !amountWrong && (
              <UpiPayment
                {...upi}
                amount={amountOf(amounts, "upi")}
                note={`Order ${order._id.slice(-6).toUpperCase()}`}
              />
            )}
          </>
        )}

        {!needsApproval && !amountWrong && due - paid > 0 && (
          <dl className="space-y-1.5 rounded-xl border bg-card p-4 text-sm" role="status">
            {fromAdvance > 0 && <Row label={t("From their advance")} value={formatMoney(fromAdvance)} />}
            {toUdhar > 0 && <Row warn label={t("Goes to udhar")} value={formatMoney(toUdhar)} />}
            {unpaid > 0 && <Row warn label={t("Still to be paid")} value={formatMoney(unpaid)} />}
          </dl>
        )}

        <DialogFooter>
          <Button
            className="h-12 text-base"
            disabled={complete.isPending || amountWrong || (isShort && !partialBill)}
            onClick={submit}
          >
            {needsApproval ? t("Ask for approval") : t("Complete order")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`text-right font-semibold tabular-nums ${warn ? "text-warn" : ""}`}>{value}</dd>
    </div>
  );
}
