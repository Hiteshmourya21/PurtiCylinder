"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CallButton } from "@/components/CallButton";
import { Choices } from "@/components/Choices";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserCancelOrderApi } from "@/hooks/api/orders/useUserOrdersApi";
import { deliveredSoFar, totalCylinders } from "@/module/orders/util/partialOrder";
import type { AgencyConfiguration, Order } from "@/types";

const REASONS = [
  { value: "mistake", label: "Ordered by mistake" },
  { value: "not_needed", label: "Not needed any more" },
  { value: "too_late", label: "Taking too long" },
  { value: "bought_elsewhere", label: "Bought somewhere else" },
  { value: "other", label: "Another reason" },
];

/** Until the agent loads the order the customer cancels it here. After that they call. */
export function CancelMyOrder({ order, config }: { order: Order; config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("mistake");
  const [note, setNote] = useState("");
  const cancel = useUserCancelOrderApi();

  if (["delivered", "completed", "cancelled"].includes(order.status)) return null;

  const { customersCanCancel = true, customerPhone } = config.businessConfig;
  const isEarly = ["pending", "assigned"].includes(order.status) && totalCylinders(deliveredSoFar(order)) === 0;
  if (!isEarly || !customersCanCancel) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <p className="text-sm">{t("To change or cancel this order, call your agency.")}</p>
        {customerPhone && <CallButton phone={customerPhone} />}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 w-full text-base text-destructive hover:text-destructive">
          {t("Cancel order")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Why do you want to cancel?")}</DialogTitle>
        </DialogHeader>
        <Choices idPrefix="cancel-mine" value={reason} onChange={setReason} options={REASONS} />
        <div className="space-y-1.5">
          <Label htmlFor="cancel-note">{t("Note (optional)")}</Label>
          <Textarea
            id="cancel-note"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-16"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {t("A cancelled order cannot be reopened. To change an order, cancel it and order again.")}
        </p>
        <DialogFooter>
          <Button variant="outline" className="h-12 text-base" onClick={() => setOpen(false)}>
            {t("Keep order")}
          </Button>
          <Button
            variant="destructive"
            className="h-12 text-base"
            disabled={cancel.isPending}
            onClick={() =>
              cancel.mutate(
                { orderId: order._id, reason, note: note.trim() || undefined },
                {
                  onSuccess: () => {
                    toast.success(t("Order cancelled."));
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Cancel order")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
