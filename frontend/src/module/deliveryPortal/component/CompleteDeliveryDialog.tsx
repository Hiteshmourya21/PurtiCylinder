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
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryDeliverOrderApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import type { Order, PaymentMethod } from "@/types";

export function CompleteDeliveryDialog({ order }: { order: Order }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [deliveredQuantity, setDeliveredQuantity] = useState<Record<string, number>>(order.quantity);
  const [collectedEmpties, setCollectedEmpties] = useState<Record<string, number>>({});
  const [collectPayment, setCollectPayment] = useState(false);
  const [amount, setAmount] = useState<number>(order.amountRemaining);
  // Defaults to credit/udhar, matching the backend's own default when no
  // method is chosen — an agent who doesn't touch this dropdown is
  // recording the amount as owed, not silently dropping it.
  const [method, setMethod] = useState<PaymentMethod>("credit");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [otp, setOtp] = useState("");
  const deliver = useDeliveryDeliverOrderApi();
  const { data: self } = useDeliverySelfApi();
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;

  const cylinderTypes = Object.keys(order.quantity);
  const truckStock = self?.filledInventory ?? {};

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
                  onChange={(e) => setAmount(Number(e.target.value) || 0)}
                />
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
              const fullyDelivered = cylinderTypes.every(
                (type) => (order.quantity[type] ?? 0) - (deliveredQuantity[type] ?? 0) <= 0,
              );
              deliver.mutate(
                {
                  orderId: order._id,
                  deliveredQuantity,
                  collectedEmpties,
                  payment: collectPayment && amount > 0 ? { amount, method, receiptNumber: receiptNumber || undefined } : undefined,
                  otp: otp.trim(),
                },
                {
                  onSuccess: () => {
                    toast.success(
                      fullyDelivered
                        ? t("Delivered — waiting on customer and admin verification.")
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
