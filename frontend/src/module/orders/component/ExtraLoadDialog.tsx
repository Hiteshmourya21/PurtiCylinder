"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDecideExtraLoadApi } from "@/hooks/api/orders/useOrdersApi";
import { formatCylinderMap, isPendingManagerAction, refName } from "@/utils/format";
import type { ExtraLoad, Order } from "@/types";
import { totalCylinders } from "../util/partialOrder";

// Answer an agent's request to load more than the order. The number can be
// lowered before approving.
export function ExtraLoadDialog({ order, request }: { order: Order; request: ExtraLoad }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState<Record<string, number>>(request.quantity);
  const decide = useDecideExtraLoadApi();

  const askedTypes = Object.keys(request.quantity);
  const tooMany = askedTypes.some((type) => (quantity[type] ?? 0) > request.quantity[type]);

  function handleDecision(approve: boolean) {
    decide.mutate(
      { orderId: order._id, approve, quantity: approve ? quantity : undefined },
      {
        onSuccess: (result) => {
          if (isPendingManagerAction(result)) toast.info(t("Submitted for admin approval."));
          else toast.success(approve ? t("Extra cylinders approved.") : t("Request rejected."));
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuantity(request.quantity);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">{t("Review")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Extra cylinders")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1 text-sm">
          <p className="font-medium">
            {t("{{name}} asks for {{quantity}} extra", {
              name: order.deliveryAgent ? refName(order.deliveryAgent) : "",
              quantity: formatCylinderMap(request.quantity),
            })}
          </p>
          <p className="text-muted-foreground">
            {t("Order")} #{order._id.slice(-6).toUpperCase()} · {formatCylinderMap(order.originQuantity)}
          </p>
          {request.note && <p className="text-muted-foreground">{request.note}</p>}
        </div>
        <CylinderQuantityFields
          cylinderTypes={askedTypes}
          values={quantity}
          onChange={setQuantity}
          hintFor={(type) => t("{{count}} asked", { count: request.quantity[type] })}
        />
        <DialogFooter>
          <Button variant="outline" disabled={decide.isPending} onClick={() => handleDecision(false)}>
            {t("Reject")}
          </Button>
          <Button
            disabled={decide.isPending || tooMany || totalCylinders(quantity) === 0}
            onClick={() => handleDecision(true)}
          >
            {t("Approve")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
