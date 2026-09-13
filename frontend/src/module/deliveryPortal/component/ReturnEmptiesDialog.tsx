"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Warehouse as WarehouseIcon } from "lucide-react";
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
import { useDeliverySelfApi } from "@/hooks/api/users/useDeliverySelfApi";
import { useDeliveryWarehousesListApi } from "@/hooks/api/warehouses/useDeliveryWarehousesApi";
import { useReturnEmptiesApi } from "@/hooks/api/delivery/useDeliveryLocationApi";

export function ReturnEmptiesDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { data: self } = useDeliverySelfApi();
  const { data: warehouses } = useDeliveryWarehousesListApi();
  const returnEmpties = useReturnEmptiesApi();

  const truckEmpties = self?.emptyInventory ?? {};
  const cylinderTypes = Object.keys(truckEmpties).filter((type) => truckEmpties[type] > 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <WarehouseIcon className="mr-1 h-4 w-4" /> {t("Return Empties")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Return empties to a warehouse")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Warehouse")}</Label>
            <Select value={warehouseId} onValueChange={setWarehouseId}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select a warehouse")} />
              </SelectTrigger>
              <SelectContent>
                {warehouses?.map((w) => (
                  <SelectItem key={w._id} value={w._id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {cylinderTypes.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("You don't have any empties in your truck.")}</p>
          ) : (
            <CylinderQuantityFields
              cylinderTypes={cylinderTypes}
              values={quantities}
              onChange={setQuantities}
              hintFor={(type) => t("{{count}} in your truck", { count: truckEmpties[type] ?? 0 })}
            />
          )}
        </div>
        <DialogFooter>
          <Button
            disabled={!warehouseId || returnEmpties.isPending}
            onClick={() =>
              returnEmpties.mutate(
                { warehouseId, quantities },
                {
                  onSuccess: () => {
                    toast.success(t("Empties returned."));
                    setQuantities({});
                    setWarehouseId("");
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
