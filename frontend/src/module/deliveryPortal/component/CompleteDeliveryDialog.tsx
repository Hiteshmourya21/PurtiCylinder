"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { deliveredSoFar, totalCylinders } from "@/module/orders/util/partialOrder";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryDeliverOrderApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import type { Order, PaymentMethod } from "@/types";

// The order's flat amountRemaining doesn't know which cylinders are being
// handed over on THIS visit — a partial delivery should suggest a payment
// scaled to what's actually being delivered now, not the whole order's
// remaining balance. Falls back to the old flat-amount behavior on orders
// placed before unitPrices existed.
function suggestAmount(order: Order, deliveredQuantity: Record<string, number>): number {
  const hasUnitPrices = order.unitPrices && Object.keys(order.unitPrices).length > 0;
  if (!hasUnitPrices) return order.amountRemaining;
  const valueOfThisDelivery = Object.entries(deliveredQuantity).reduce(
    (sum, [type, qty]) => sum + (order.unitPrices[type] ?? 0) * qty,
    0,
  );
  return Math.min(order.amountRemaining, valueOfThisDelivery);
}

export function CompleteDeliveryDialog({ order }: { order: Order }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [deliveredQuantity, setDeliveredQuantity] = useState<Record<string, number>>(order.quantity);
  const [collectedEmpties, setCollectedEmpties] = useState<Record<string, number>>({});
  // Defaults to checked whenever the order still owes money — this used to
  // default off, and an agent who forgot to tick it (easy to miss, since the
  // Amount/Method fields only appear once checked) would silently deliver
  // cylinders while recording zero payment, with no error or warning. Opt-out
  // is much safer than opt-in for something that loses real money if skipped.
  const [collectPayment, setCollectPayment] = useState(() => order.amountRemaining > 0);
  const [amount, setAmount] = useState<number>(() => suggestAmount(order, order.quantity));
  // Once the agent edits the amount themselves, stop overwriting it as they
  // adjust cylinder quantities — the suggestion is a starting point, not a
  // forced value.
  const [amountTouched, setAmountTouched] = useState(false);
  // Defaults to credit/udhar, matching the backend's own default when no
  // method is chosen — an agent who doesn't touch this dropdown is
  // recording the amount as owed, not silently dropping it.
  const [method, setMethod] = useState<PaymentMethod>("credit");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [restPlan, setRestPlan] = useState<"later" | "not_needed">("later");
  const deliver = useDeliveryDeliverOrderApi();
  const { data: self } = useDeliverySelfApi();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  const cylinderTypes = Object.keys(order.quantity);
  const truckStock = self?.filledInventory ?? {};
  const hasUnitPrices = Object.keys(order.unitPrices ?? {}).length > 0;
  const restCount = cylinderTypes.reduce(
    (sum, type) => sum + Math.max(0, (order.quantity[type] ?? 0) - (deliveredQuantity[type] ?? 0)),
    0,
  );
  const fullyDelivered = restCount === 0;
  // Nothing handed over on any visit means there is nothing to complete.
  const deliveredAny = totalCylinders(deliveredQuantity) > 0 || totalCylinders(deliveredSoFar(order)) > 0;
  const restNotNeeded = !fullyDelivered && deliveredAny && restPlan === "not_needed";

  useEffect(() => {
    if (!amountTouched) {
      setAmount(suggestAmount(order, deliveredQuantity));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveredQuantity]);

  // A partial delivery leaves this same dialog instance mounted (the order
  // row doesn't remount, just re-renders with updated order data) — without
  // this, reopening it for the NEXT visit would carry over the previous
  // visit's now-stale OTP, delivered quantities, and typed amount instead of
  // reflecting what's actually still outstanding on the order.
  useEffect(() => {
    if (open) {
      setDeliveredQuantity(order.quantity);
      setCollectedEmpties({});
      setCollectPayment(order.amountRemaining > 0);
      setAmount(suggestAmount(order, order.quantity));
      setAmountTouched(false);
      setReceiptNumber("");
      setOtp("");
      setRestPlan("later");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (agencyConfig && !hasUdhar && method === "credit") {
      setMethod("cash");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agencyConfig, hasUdhar]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">{t("Complete Delivery")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Complete delivery")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="delivery-otp">{t("Delivery OTP")}</Label>
            <Input
              id="delivery-otp"
              inputMode="numeric"
              placeholder={t("Ask the customer for their OTP")}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("Cylinders delivered")}</Label>
            <CylinderQuantityFields
              cylinderTypes={cylinderTypes}
              values={deliveredQuantity}
              onChange={setDeliveredQuantity}
              hintFor={(type) => t("{{count}} in your truck", { count: truckStock[type] ?? 0 })}
            />
          </div>
          {!fullyDelivered && deliveredAny && (
            <div className="space-y-2 rounded-md border p-3">
              <Label>{t("What about the other {{count}}?", { count: restCount })}</Label>
              <RadioGroup value={restPlan} onValueChange={(v) => setRestPlan(v as "later" | "not_needed")}>
                <div className="flex items-center gap-2">
                  <RadioGroupItem id="rest-later" value="later" />
                  <Label htmlFor="rest-later" className="font-normal">
                    {t("I will bring them later")}
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem id="rest-not-needed" value="not_needed" />
                  <Label htmlFor="rest-not-needed" className="font-normal">
                    {t("Customer does not need them")}
                  </Label>
                </div>
              </RadioGroup>
            </div>
          )}
          <div>
            <Label className="mb-1.5 block">{t("Empty cylinders collected")}</Label>
            <CylinderQuantityFields cylinderTypes={cylinderTypes} values={collectedEmpties} onChange={setCollectedEmpties} />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="collect-payment"
              type="checkbox"
              checked={collectPayment}
              onChange={(e) => setCollectPayment(e.target.checked)}
              className="h-4 w-4"
            />
            <Label htmlFor="collect-payment">{t("Record a payment")}</Label>
          </div>

          {collectPayment && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="amount">{t("Amount")}</Label>
                <Input
                  id="amount"
                  type="number"
                  min={0}
                  value={amount}
                  onChange={(e) => {
                    setAmount(Number(e.target.value) || 0);
                    setAmountTouched(true);
                  }}
                />
                {hasUnitPrices && (
                  <p className="text-xs text-muted-foreground">
                    {Object.entries(deliveredQuantity)
                      .filter(([, qty]) => qty > 0)
                      .map(([type, qty]) => `${type}kg × ${qty} @ ₹${order.unitPrices[type] ?? 0}`)
                      .join(", ") || t("No cylinders being delivered")}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>{t("Method")}</Label>
                <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">{t("Cash")}</SelectItem>
                    <SelectItem value="upi">{t("UPI")}</SelectItem>
                    <SelectItem value="card">{t("Card")}</SelectItem>
                    {hasUdhar && <SelectItem value="credit">{t("Credit (Udhar)")}</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="receipt">{t("Receipt number (optional)")}</Label>
                <Input id="receipt" value={receiptNumber} onChange={(e) => setReceiptNumber(e.target.value)} />
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button
            disabled={deliver.isPending}
            onClick={() => {
              if (!otp.trim()) {
                toast.error(t("Enter the OTP the customer read out to you."));
                return;
              }
              const overTruckLimit = Object.entries(deliveredQuantity).find(
                ([type, qty]) => qty > (truckStock[type] ?? 0),
              );
              if (overTruckLimit) {
                toast.error(
                  t("You only have {{count}} × {{type}}kg in your truck.", {
                    count: truckStock[overTruckLimit[0]] ?? 0,
                    type: overTruckLimit[0],
                  }),
                );
                return;
              }
              deliver.mutate(
                {
                  orderId: order._id,
                  deliveredQuantity,
                  collectedEmpties,
                  payment: collectPayment && amount > 0 ? { amount, method, receiptNumber: receiptNumber || undefined } : undefined,
                  otp: otp.trim(),
                  restNotNeeded: restNotNeeded || undefined,
                },
                {
                  onSuccess: () => {
                    toast.success(
                      fullyDelivered
                        ? t("Delivered — waiting on customer and admin verification.")
                        : restNotNeeded
                          ? t("Saved. Your agency will complete this order.")
                          : t("Partial delivery recorded."),
                    );
                    setOpen(false);
                  },
                },
              );
            }}
          >
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
