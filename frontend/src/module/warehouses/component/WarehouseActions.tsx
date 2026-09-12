"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useFactoryMovementApi, useTransferStockApi, useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import type { Warehouse } from "@/types";

function FactoryMovementDialog({ warehouse, direction }: { warehouse: Warehouse; direction: "in" | "out" }) {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const [open, setOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const movement = useFactoryMovementApi(direction);

  const label = direction === "in" ? "Receive Filled from Factory" : "Send Empties to Factory";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t(label)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t(label)} — {warehouse.name}
          </DialogTitle>
        </DialogHeader>
        <CylinderQuantityFields
          cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
          values={quantities}
          onChange={setQuantities}
        />
        <DialogFooter>
          <Button
            disabled={movement.isPending}
            onClick={() =>
              movement.mutate(
                { warehouseId: warehouse._id, quantities },
                {
                  onSuccess: () => {
                    toast.success(t("Stock updated."));
                    setQuantities({});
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

function TransferStockDialog({ warehouse }: { warehouse: Warehouse }) {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const { data: warehouses } = useWarehousesListApi();
  const [open, setOpen] = useState(false);
  const [toWarehouseId, setToWarehouseId] = useState<string>("");
  const [filled, setFilled] = useState<Record<string, number>>({});
  const transfer = useTransferStockApi();

  const otherWarehouses = warehouses?.filter((w) => w._id !== warehouse._id) ?? [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={otherWarehouses.length === 0}>
          {t("Transfer Stock")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("Transfer from")} {warehouse.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("To warehouse")}</Label>
            <Select value={toWarehouseId} onValueChange={setToWarehouseId}>
              <SelectTrigger>
                <SelectValue placeholder={t("Select a warehouse")} />
              </SelectTrigger>
              <SelectContent>
                {otherWarehouses.map((w) => (
                  <SelectItem key={w._id} value={w._id}>
                    {w.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <CylinderQuantityFields
            cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
            values={filled}
            onChange={setFilled}
          />
        </div>
        <DialogFooter>
          <Button
            disabled={transfer.isPending || !toWarehouseId}
            onClick={() =>
              transfer.mutate(
                { warehouseId: warehouse._id, toWarehouseId, filled },
                {
                  onSuccess: () => {
                    toast.success(t("Stock transferred."));
                    setFilled({});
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

export function WarehouseActions({ warehouse }: { warehouse: Warehouse }) {
  return (
    <div className="flex flex-wrap gap-2">
      <FactoryMovementDialog warehouse={warehouse} direction="in" />
      <FactoryMovementDialog warehouse={warehouse} direction="out" />
      <TransferStockDialog warehouse={warehouse} />
    </div>
  );
}
