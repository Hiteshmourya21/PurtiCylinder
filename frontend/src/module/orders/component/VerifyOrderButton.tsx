"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useVerifyAdminOrderApi } from "@/hooks/api/orders/useOrdersApi";
import type { Order, OrderSettlement } from "@/types";
import { formatMoney, isPendingManagerAction, refName } from "@/utils/format";
import { CompleteOrderLabel, RestSettlement, useRestSettlement } from "./RestSettlement";

// Closes a delivered order. If money is still owed, it first asks what happens to it.
export function VerifyOrderButton({
  order,
  label,
  size,
  className,
}: {
  order: Order;
  label: string;
  size?: "sm";
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const verify = useVerifyAdminOrderApi();

  const complete = (settlements?: OrderSettlement[]) =>
    verify.mutate(
      { orderId: order._id, settlements },
      {
        onSuccess: (result) => {
          if (isPendingManagerAction(result)) toast.info(t("Submitted for admin approval."));
          else toast.success(t("Order verified and completed."));
          setOpen(false);
        },
      },
    );

  if (order.amountRemaining <= 0) {
    return (
      <Button size={size} className={className} disabled={verify.isPending} onClick={() => complete()}>
        {t(label)}
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size={size} className={className}>
          {t(label)}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <SettleAndComplete order={order} saving={verify.isPending} onCancel={() => setOpen(false)} onComplete={complete} />
      </DialogContent>
    </Dialog>
  );
}

function SettleAndComplete({
  order,
  saving,
  onCancel,
  onComplete,
}: {
  order: Order;
  saving: boolean;
  onCancel: () => void;
  onComplete: (settlements?: OrderSettlement[]) => void;
}) {
  const { t } = useTranslation();
  const rest = useRestSettlement(order, order.amountRemaining, { creditBack: order.pendingRepaymentAmount });

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t("Complete order")} #{order._id.slice(-6).toUpperCase()}
        </DialogTitle>
      </DialogHeader>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-md border p-3 text-sm">
        <dt className="text-muted-foreground">{t("Customer")}</dt>
        <dd className="text-right font-medium">{refName(order.consumer)}</dd>
        <dt className="text-muted-foreground">{t("Total amount")}</dt>
        <dd className="text-right font-medium tabular-nums">{formatMoney(order.totalAmount)}</dd>
        <dt className="text-muted-foreground">{t("Already recorded")}</dt>
        <dd className="text-right font-medium tabular-nums">{formatMoney(order.amountCollected)}</dd>
        <dt className="text-muted-foreground">{t("Still to be paid")}</dt>
        <dd className="text-right font-semibold tabular-nums">{formatMoney(order.amountRemaining)}</dd>
      </dl>
      <RestSettlement state={rest} />
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {t("Go back")}
        </Button>
        <Button
          onClick={() => onComplete(rest.settlements)}
          disabled={saving || rest.amountIsWrong || rest.overLimit}
        >
          <CompleteOrderLabel state={rest} />
        </Button>
      </DialogFooter>
    </>
  );
}
