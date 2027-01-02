"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import {
  useManualAdjustmentApi,
  useTransferStockApi,
  useWarehousesListApi,
  type FactoryTrade,
} from "@/hooks/api/warehouses/useWarehousesApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { useAppSelector } from "@/redux/hooks";
import type { Warehouse } from "@/types";
import { FACTORY_TRADES, FactoryDialog } from "./FactoryDialog";

function TransferStockDialog({ warehouse, onClose }: { warehouse: Warehouse; onClose: () => void }) {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const { data: warehouses } = useWarehousesListApi();
  const [toWarehouseId, setToWarehouseId] = useState<string>("");
  const [filled, setFilled] = useState<Record<string, number>>({});
  const transfer = useTransferStockApi();

  const otherWarehouses = warehouses?.filter((w) => w._id !== warehouse._id) ?? [];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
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
              <SelectTrigger aria-label={t("To warehouse")} className="w-full">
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
                    onClose();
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

function ManualAdjustmentDialog({ warehouse, onClose }: { warehouse: Warehouse; onClose: () => void }) {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const [filled, setFilled] = useState<Record<string, number>>({});
  const [empty, setEmpty] = useState<Record<string, number>>({});
  const [factory, setFactory] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const adjust = useManualAdjustmentApi();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("Manual stock adjustment")} — {warehouse.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-muted-foreground">
            {t("Type only the difference: 5 to add, -5 to take away. To start, enter what is at the factory today.")}
          </p>
          <div>
            <Label className="mb-1.5 block">{t("Filled cylinders")}</Label>
            <CylinderQuantityFields
              cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
              values={filled}
              onChange={setFilled}
              allowNegative
            />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("Empty cylinders")}</Label>
            <CylinderQuantityFields
              cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
              values={empty}
              onChange={setEmpty}
              allowNegative
              idPrefix="empty"
            />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("At the factory")}</Label>
            <CylinderQuantityFields
              cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
              values={factory}
              onChange={setFactory}
              allowNegative
              idPrefix="factory"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adjustment-note">{t("Reason")}</Label>
            <Textarea
              id="adjustment-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("e.g. Recount after breakage")}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={adjust.isPending || !note.trim()}
            onClick={() =>
              adjust.mutate(
                { warehouseId: warehouse._id, filled, empty, factory, note: note.trim() },
                {
                  onSuccess: () => {
                    toast.success(t("Stock adjusted."));
                    onClose();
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

type Action = FactoryTrade | "transfer" | "adjust";

export function WarehouseActions({ warehouse }: { warehouse: Warehouse }) {
  const { t } = useTranslation();
  const { data: warehouses } = useWarehousesListApi();
  const isOwner = useAppSelector((state) => state.adminUser.user?.role) === "admin";
  const [action, setAction] = useState<Action | null>(null);
  const close = () => setAction(null);

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={() => setAction("out")}>
        {t("Send for refill")}
      </Button>
      <Button variant="outline" size="sm" onClick={() => setAction("in")}>
        {t("Receive filled")}
      </Button>
      {isOwner && (
        <Button variant="outline" size="sm" onClick={() => setAction("buy")}>
          {t("Buy cylinders")}
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            {t("More")} <ChevronDown className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {totalCylinders(warehouse.faultyStock ?? {}) > 0 && (
            <DropdownMenuItem onSelect={() => setAction("faulty")}>{t(FACTORY_TRADES.faulty.title)}</DropdownMenuItem>
          )}
          {(warehouses?.length ?? 0) > 1 && (
            <DropdownMenuItem onSelect={() => setAction("transfer")}>{t("Transfer Stock")}</DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setAction("adjust")}>{t("Manual Adjustment")}</DropdownMenuItem>
          {isOwner && (
            <DropdownMenuItem onSelect={() => setAction("giveBack")}>{t(FACTORY_TRADES.giveBack.title)}</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {action === "transfer" ? (
        <TransferStockDialog warehouse={warehouse} onClose={close} />
      ) : action === "adjust" ? (
        <ManualAdjustmentDialog warehouse={warehouse} onClose={close} />
      ) : (
        action && <FactoryDialog warehouse={warehouse} trade={action} onClose={close} />
      )}
    </div>
  );
}
