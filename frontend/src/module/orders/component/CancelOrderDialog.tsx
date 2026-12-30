"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCancelOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { formatCylinderMap, isPendingManagerAction, refName } from "@/utils/format";
import type { Order } from "@/types";
import { isLoadedOrder } from "../util/partialOrder";
import { CylindersPlace, type CylindersAt } from "./CylindersPlace";

export function CancelOrderDialog({
  order,
  label = "Cancel order",
  variant = "outline",
}: {
  order: Order;
  label?: string;
  variant?: "outline" | "ghost";
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [cylindersAt, setCylindersAt] = useState<CylindersAt>("truck");
  const cancelOrder = useCancelOrderApi();
  const isLoaded = isLoadedOrder(order);

  function handleCancel() {
    cancelOrder.mutate(
      { orderId: order._id, reason: reason.trim() || undefined,
        returnToWarehouse: isLoaded ? cylindersAt === "warehouse" : undefined,
      },
      {
        onSuccess: (result) => {
          if (isPendingManagerAction(result)) toast.info(t("Submitted for admin approval."));
          else toast.success(t("Order cancelled."));
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size="sm" className="text-destructive hover:text-destructive">
          {t(label)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("Cancel order")} #{order._id.slice(-6).toUpperCase()}?
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-1 text-sm">
          <p className="font-medium">
            {refName(order.consumer)} · {formatCylinderMap(order.originQuantity)}
          </p>
          <p className="text-muted-foreground">{t("A cancelled order cannot be reopened.")}</p>
        </div>
        {isLoaded && <CylindersPlace order={order} value={cylindersAt} onChange={setCylindersAt} />}
        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason">{t("Reason (optional)")}</Label>
          <Textarea
            id="cancel-reason"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-16"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("Keep order")}
          </Button>
          <Button variant="destructive" onClick={handleCancel} disabled={cancelOrder.isPending}>
            {t("Cancel order")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
