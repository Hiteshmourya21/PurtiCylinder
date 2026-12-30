"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryLoadMoreApi } from "@/hooks/api/orders/useDeliveryOrdersApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, refName } from "@/utils/format";
import type { Order } from "@/types";
import { GodownFields } from "./GodownFields";

/** For an order that needs more cylinders than the truck has for it. */
export function LoadMoreButton({ order, missing }: { order: Order; missing: Record<string, number> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<Record<string, number>>({});
  const loadMore = useDeliveryLoadMoreApi();
  const quantity = Object.fromEntries(
    Object.entries(missing).map(([type, max]) => [type, Math.min(typed[type] ?? max, max)]),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 w-full text-base">
          {t("Load {{quantity}} more from the godown", { quantity: formatCylinderMap(missing) })}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Load your truck")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("This order")} · {refName(order.sourceWarehouse)}
        </p>
        <GodownFields max={missing} values={quantity} onChange={setTyped} />
        <DialogFooter>
          <Button
            className="h-12 text-base"
            disabled={loadMore.isPending || totalCylinders(quantity) === 0}
            onClick={() =>
              loadMore.mutate(
                { orderId: order._id, quantity },
                {
                  onSuccess: () => {
                    toast.success(t("Loaded."));
                    setTyped({});
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Load {{count}} cylinders", { count: totalCylinders(quantity) })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
