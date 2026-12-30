"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PackageMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { QuantityStepper } from "@/components/QuantityStepper";
import { CustomerPicker } from "@/components/CustomerPicker";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryCustomersListApi } from "@/hooks/api/users/useDeliveryCustomersApi";
import { useCreatePickupRequestApi } from "@/hooks/api/pickupRequests/useDeliveryPickupRequestsApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import type { User } from "@/types";

// The agent asks for a number of empties, the customer approves it in their own
// portal, and only then do the cylinders move (see PickupRequestsService.respond
// on the backend). The customer can hand over fewer, never more.
export function RequestPickupDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState<User | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const createRequest = useCreatePickupRequestApi();

  const heldOf = (type: string) => (customer?.emptyInventory?.[type] ?? 0) + (customer?.filledInventory?.[type] ?? 0);
  const types = (agencyConfig?.businessConfig.cylinderTypes ?? []).filter((type) => heldOf(type) > 0);

  function reset() {
    setCustomer(null);
    setQuantities({});
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 text-base">
          <PackageMinus className="mr-1 h-4 w-4" /> {t("Collect empties from customer")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Collect empties from customer")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Customer")}</Label>
            <CustomerPicker
              useCustomers={useDeliveryCustomersListApi}
              value={customer}
              onChange={(next) => {
                setCustomer(next);
                setQuantities({});
              }}
            />
            <p className="text-xs text-muted-foreground">
              {t("The customer must approve it in their app before you take them.")}
            </p>
          </div>

          {customer && (
            <fieldset>
              <legend className="font-medium">{t("How many empty cylinders to collect?")}</legend>
              {types.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t("This customer has no cylinders on record.")}</p>
              ) : (
                types.map((type) => (
                  <QuantityStepper
                    key={type}
                    type={type}
                    hint={t("{{held}} with the customer", { held: heldOf(type) })}
                    max={heldOf(type)}
                    value={quantities[type] ?? 0}
                    onChange={(qty) => setQuantities({ ...quantities, [type]: qty })}
                  />
                ))
              )}
            </fieldset>
          )}
        </div>
        <DialogFooter>
          <Button
            className="h-12 text-base"
            disabled={!customer || totalCylinders(quantities) === 0 || createRequest.isPending}
            onClick={() =>
              customer &&
              createRequest.mutate(
                { customerId: customer._id, quantities },
                {
                  onSuccess: () => {
                    toast.success(t("Request sent. The customer must approve it."));
                    reset();
                    setOpen(false);
                  },
                },
              )
            }
          >
            {t("Ask the customer")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
