"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useCompletePartialOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { useLedgerStatementApi } from "@/hooks/api/ledger/useLedgerApi";
import { formatCylinderMap, formatMoney, isPendingManagerAction, refId, refName } from "@/utils/format";
import type { ClosedShortReason, Order } from "@/types";
import {
  CLOSED_SHORT_REASON_LABELS,
  deliveredSoFar,
  previewPartialBill,
  stillToDeliver,
  totalCylinders,
} from "../util/partialOrder";

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className={strong ? "font-semibold" : "font-medium"}>{value}</span>
    </div>
  );
}

// Closes a part-delivered order with what was handed over (8 of 10) and
// bills only that. Shows the money outcome before anything is saved.
export function CompletePartialDialog({ order }: { order: Order }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ClosedShortReason | "">(order.restNotNeeded ? "customer_does_not_need" : "");
  const [note, setNote] = useState("");
  const [returnTo, setReturnTo] = useState<"truck" | "warehouse">("truck");
  const completePartial = useCompletePartialOrderApi();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const consumerId = refId(order.consumer);
  const { data: ledger } = useLedgerStatementApi(open ? (consumerId ?? undefined) : undefined);

  const delivered = deliveredSoFar(order);
  const bill = previewPartialBill(order);
  const hasUdhar = agencyConfig?.features.udharManagement ?? true;
  const overUdharLimit =
    hasUdhar && ledger?.udharLimit != null && ledger.currentBalance - (bill?.creditBack ?? 0) > ledger.udharLimit;

  function handleComplete() {
    if (!reason) {
      toast.error(t("Choose why the rest is not being delivered."));
      return;
    }
    completePartial.mutate(
      {
        orderId: order._id,
        reason,
        note: note.trim() || undefined,
        returnToWarehouse: returnTo === "warehouse",
      },
      {
        onSuccess: (result) => {
          if (isPendingManagerAction(result)) toast.info(t("Submitted for admin approval."));
          else toast.success(t("Order completed with the delivered cylinders."));
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PackageCheck className="mr-1.5 h-4 w-4" />
          {t("Complete with {{count}} delivered", { count: totalCylinders(delivered) })}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t("Complete order")} #{order._id.slice(-6).toUpperCase()}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("{{name}} is billed only for the cylinders received. This closes the order.", {
            name: refName(order.consumer),
          })}
        </p>

        <div className="space-y-2 rounded-md border p-3 text-sm">
          <Row label={t("Delivered")} value={formatCylinderMap(delivered)} />
          <Row label={t("Not delivered")} value={formatCylinderMap(stillToDeliver(order))} />
          <Row label={t("Bill before")} value={formatMoney(order.totalAmount)} />
          {bill && (
            <>
              <Row label={t("Bill now")} value={formatMoney(bill.total)} strong />
              <Row label={t("Already recorded")} value={formatMoney(order.amountCollected)} />
              {bill.creditBack > 0 && (
                <Row label={t("Credited to customer's khata")} value={formatMoney(bill.creditBack)} />
              )}
              {bill.stillDue > 0 && <Row label={t("Still to be paid")} value={formatMoney(bill.stillDue)} />}
            </>
          )}
        </div>

        {!bill && (
          <p className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">
            {t("This older order has no price per cylinder, so its bill cannot be recalculated.")}
          </p>
        )}
        {overUdharLimit && (
          <p className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">
            {t("This customer is over their udhar limit — raise their limit or record a repayment before completing.")}{" "}
            <Link href={`/admin/customers/${consumerId}`} className="underline">
              {t("View customer")}
            </Link>
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="partial-reason">{t("Why is the rest not being delivered?")}</Label>
          <Select value={reason} onValueChange={(v) => setReason(v as ClosedShortReason)}>
            <SelectTrigger id="partial-reason" className="w-full">
              <SelectValue placeholder={t("Choose a reason")} />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CLOSED_SHORT_REASON_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {t(label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {order.deliveryAgent && (
          <div className="space-y-2">
            <Label>{t("Where are the undelivered cylinders?")}</Label>
            <RadioGroup value={returnTo} onValueChange={(v) => setReturnTo(v as "truck" | "warehouse")}>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="rest-truck" value="truck" />
                <Label htmlFor="rest-truck" className="font-normal">
                  {t("On the agent's truck")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="rest-warehouse" value="warehouse" />
                <Label htmlFor="rest-warehouse" className="font-normal">
                  {t("Back in {{name}}", { name: refName(order.sourceWarehouse) })}
                </Label>
              </div>
            </RadioGroup>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="partial-note">{t("Note (optional)")}</Label>
          <Textarea
            id="partial-note"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-16"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("Go back")}
          </Button>
          <Button onClick={handleComplete} disabled={completePartial.isPending || !bill || overUdharLimit}>
            {t("Complete order")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
