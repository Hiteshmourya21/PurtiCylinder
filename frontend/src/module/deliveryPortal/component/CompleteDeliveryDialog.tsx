"use client";

import { useState } from "react";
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
import type { Order, PaymentMethod } from "@/types";

export function CompleteDeliveryDialog({ order }: { order: Order }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [deliveredQuantity, setDeliveredQuantity] = useState<Record<string, number>>(order.quantity);
  const [collectedEmpties, setCollectedEmpties] = useState<Record<string, number>>({});
  const [collectPayment, setCollectPayment] = useState(false);
  const [amount, setAmount] = useState<number>(order.amountRemaining);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [receiptNumber, setReceiptNumber] = useState("");
  const deliver = useDeliveryDeliverOrderApi();

  const cylinderTypes = Object.keys(order.quantity);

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
          <div>
            <Label className="mb-1.5 block">{t("Cylinders delivered")}</Label>
            <CylinderQuantityFields cylinderTypes={cylinderTypes} values={deliveredQuantity} onChange={setDeliveredQuantity} />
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
                    <SelectItem value="credit">{t("Credit (Udhar)")}</SelectItem>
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
            onClick={() =>
              deliver.mutate(
                {
                  orderId: order._id,
                  deliveredQuantity,
                  collectedEmpties,
                  payment: collectPayment && amount > 0 ? { amount, method, receiptNumber: receiptNumber || undefined } : undefined,
                },
                {
                  onSuccess: () => {
                    toast.success(t("Delivery completed."));
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
