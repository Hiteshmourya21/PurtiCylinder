"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PackagePlus, Warehouse as WarehouseIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDeliveryWarehousesListApi } from "@/hooks/api/warehouses/useDeliveryWarehousesApi";
import { useTruckStockApi } from "@/hooks/api/delivery/useDeliveryLocationApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";

const COPY = {
  empty: {
    trigger: "Return Empties",
    title: "Return empties to a warehouse",
    none: "You don't have any empties in your truck.",
    hint: "{{count}} in your truck",
    done: "Empties returned.",
  },
  filled: {
    trigger: "Return Filled",
    title: "Return spare filled cylinders",
    none: "You have no spare filled cylinders.",
    hint: "{{count}} spare",
    done: "Filled cylinders returned.",
  },
  faulty: {
    trigger: "Return Faulty",
    title: "Return faulty cylinders",
    none: "You have no faulty cylinders.",
    hint: "{{count}} in your truck",
    done: "Faulty cylinders returned.",
  },
  load: {
    trigger: "Load spare",
    title: "Load spare cylinders",
    none: "This warehouse has no filled cylinders.",
    hint: "{{count}} filled in the warehouse",
    done: "Spare cylinders loaded.",
  },
} as const;

// Cylinders going from the truck to a warehouse, or spare ones the other way. `available` is
// what may go back: every empty or faulty one on the truck, or the filled cylinders left over
// after the loaded orders. Loading takes from the warehouse's own stock. The backend checks it again.
export function TruckStockDialog({
  kind,
  available: onTruck = {},
}: {
  kind: keyof typeof COPY;
  /** Left out when loading. */
  available?: Record<string, number>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [warehouseId, setWarehouseId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { data: warehouses } = useDeliveryWarehousesListApi();
  const moveStock = useTruckStockApi(kind);
  const copy = COPY[kind];
  const Icon = kind === "load" ? PackagePlus : WarehouseIcon;
  const isLoading = kind === "load";
  const available = isLoading ? (warehouses?.find((w) => w._id === warehouseId)?.filledStock ?? {}) : onTruck;
  const cylinderTypes = Object.keys(available).filter((type) => available[type] > 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 text-base">
          <Icon className="mr-1 h-4 w-4" /> {t(copy.trigger)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(copy.title)}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("Warehouse")}</Label>
            <Select value={warehouseId} onValueChange={(next) => {
              setWarehouseId(next);
              if (isLoading) setQuantities({});
            }}>
              <SelectTrigger aria-label={t("Warehouse")} className="w-full">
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
          {isLoading && !warehouseId ? null : cylinderTypes.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t(copy.none)}</p>
          ) : (
            <CylinderQuantityFields
              cylinderTypes={cylinderTypes}
              values={quantities}
              onChange={setQuantities}
              hintFor={(type) => t(copy.hint, { count: available[type] ?? 0 })}
            />
          )}
        </div>
        <DialogFooter>
          <Button
            disabled={!warehouseId || totalCylinders(quantities) === 0 || moveStock.isPending}
            onClick={() =>
              moveStock.mutate(
                { warehouseId, quantities },
                {
                  onSuccess: () => {
                    toast.success(t(copy.done));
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
