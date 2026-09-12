"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PackageMinus } from "lucide-react";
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
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryCustomersListApi } from "@/hooks/api/users/useDeliveryCustomersApi";
import { useCollectEmptiesApi } from "@/hooks/api/delivery/useDeliveryLocationApi";

export function CollectEmptiesDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const { data: customers } = useDeliveryCustomersListApi({ limit: 200 });
  const collectEmpties = useCollectEmptiesApi();

  const customer = customers?.data.find((c) => c._id === customerId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <PackageMinus className="mr-1 h-4 w-4" /> {t("Collect Empties")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Collect empties from a customer")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Customer")}</Label>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select a customer")} />
              </SelectTrigger>
              <SelectContent>
                {customers?.data.map((c) => (
                  <SelectItem key={c._id} value={c._id}>
                    {c.name} {c.phone ? `(${c.phone})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {customer && (
              <p className="text-xs text-muted-foreground">
                {t("This customer has these cylinders on record — you can only collect up to that many.")}
              </p>
            )}
          </div>
          <CylinderQuantityFields
            cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
            values={quantities}
            onChange={setQuantities}
            hintFor={(type) => (customer ? t("{{count}} at customer", { count: customer.emptyInventory?.[type] ?? 0 }) : undefined)}
          />
        </div>
        <DialogFooter>
          <Button
            disabled={!customerId || collectEmpties.isPending}
            onClick={() =>
              collectEmpties.mutate(
                { customerId, quantities },
                {
                  onSuccess: () => {
                    toast.success(t("Empties collected."));
                    setQuantities({});
                    setCustomerId("");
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
