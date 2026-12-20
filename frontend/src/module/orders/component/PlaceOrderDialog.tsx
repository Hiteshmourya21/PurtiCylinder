"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useUsersListApi } from "@/hooks/api/users/useUsersApi";
import { usePlaceOrderApi } from "@/hooks/api/orders/useOrdersApi";
import { isPendingManagerAction } from "@/utils/format";

export function PlaceOrderDialog({
  open: openProp,
  onOpenChange,
}: {
  // Given together when something else opens the dialog; then it shows no button.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;
  const [consumerId, setConsumerId] = useState("");
  const [quantity, setQuantity] = useState<Record<string, number>>({});
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const { data: customers } = useUsersListApi("consumer", { limit: 200 });
  const placeOrder = usePlaceOrderApi();

  function handleSubmit() {
    if (!consumerId) {
      toast.error(t("Select a customer."));
      return;
    }
    const totalQty = Object.values(quantity).reduce((sum, n) => sum + n, 0);
    if (totalQty <= 0) {
      toast.error(t("Enter at least one cylinder quantity."));
      return;
    }
    placeOrder.mutate(
      { consumerId, quantity },
      {
        onSuccess: (result) => {
          toast.success(isPendingManagerAction(result) ? t("Submitted for admin approval.") : t("Order placed."));
          setConsumerId("");
          setQuantity({});
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {openProp === undefined && (
        <DialogTrigger asChild>
          <Button>
            <Plus className="mr-1 h-4 w-4" /> {t("Place Order")}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Place a new order")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Customer")}</Label>
            <Select value={consumerId} onValueChange={setConsumerId}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select a customer")} />
              </SelectTrigger>
              <SelectContent>
                {customers?.data.map((customer) => (
                  <SelectItem key={customer._id} value={customer._id}>
                    {customer.name} {customer.phone ? `(${customer.phone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <CylinderQuantityFields
            cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
            values={quantity}
            onChange={setQuantity}
          />
        </div>
        <DialogFooter>
          <Button onClick={handleSubmit} disabled={placeOrder.isPending}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
