"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useConfirmPickupApi } from "@/hooks/api/orders/useOrdersApi";
import { isPendingManagerAction } from "@/utils/format";

// The warehouse-manager witness step — verifying how many cylinders were
// actually loaded onto the truck for this delivery. Never touches
// inventory (the agent's own pickup already did that); this is a
// confirm-and-log action only. Seeded from the order's own quantities so
// the common case (everything matches) is a single click.
export function ConfirmPickupDialog({
  orderId,
  originQuantity,
}: {
  orderId: string;
  originQuantity: Record<string, number>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [confirmedQuantity, setConfirmedQuantity] = useState<Record<string, number>>(originQuantity);
  const confirmPickup = useConfirmPickupApi();

  function handleConfirm() {
    confirmPickup.mutate(
      { orderId, confirmedQuantity },
      {
        onSuccess: (result) => {
          toast.success(
            isPendingManagerAction(result) ? t("Submitted for admin approval.") : t("Pickup confirmed."),
          );
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full">
          <PackageCheck className="mr-1.5 h-4 w-4" />
          {t("Confirm Truck Pickup")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Confirm Truck Pickup")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("Verify how many cylinders were actually loaded for this delivery.")}
        </p>
        <CylinderQuantityFields
          cylinderTypes={Object.keys(originQuantity)}
          values={confirmedQuantity}
          onChange={setConfirmedQuantity}
        />
        <DialogFooter>
          <Button onClick={handleConfirm} disabled={confirmPickup.isPending}>
            {t("Confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
