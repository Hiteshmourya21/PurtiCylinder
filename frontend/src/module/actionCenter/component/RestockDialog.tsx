"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, PackagePlus, Warehouse as WarehouseIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import {
  useWarehousesListApi,
  useFactoryMovementApi,
  useTransferStockApi,
} from "@/hooks/api/warehouses/useWarehousesApi";

// A focused, single-cylinder-type restock action for the Action Center's low
// stock list — picks up exactly where the low-stock alert leaves off,
// without needing to navigate to the Warehouses page and find the right
// card. Reuses the same mutations WarehouseActions.tsx uses per-warehouse.
export function RestockDialog({ cylinderType }: { cylinderType: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"factory" | "transfer">("factory");
  const [warehouseId, setWarehouseId] = useState("");
  const [fromWarehouseId, setFromWarehouseId] = useState("");
  const [quantity, setQuantity] = useState<number>(0);
  const { data: warehouses } = useWarehousesListApi();
  const factoryIn = useFactoryMovementApi("in");
  const transfer = useTransferStockApi();

  const isPending = factoryIn.isPending || transfer.isPending;
  const toWarehouseOptions = warehouses?.filter((w) => w._id !== fromWarehouseId) ?? [];
  const targetWarehouse = warehouses?.find((w) => w._id === warehouseId);
  const sourceWarehouse = warehouses?.find((w) => w._id === fromWarehouseId);
  const targetStock = targetWarehouse?.filledStock[cylinderType] ?? 0;
  const sourceStock = sourceWarehouse?.filledStock[cylinderType] ?? 0;
  const exceedsSourceStock = mode === "transfer" && quantity > sourceStock;

  function reset() {
    setWarehouseId("");
    setFromWarehouseId("");
    setQuantity(0);
  }

  function handleSave() {
    if (quantity <= 0) {
      toast.error(t("Enter a quantity greater than zero."));
      return;
    }
    if (mode === "factory") {
      if (!warehouseId) {
        toast.error(t("Select a warehouse."));
        return;
      }
      factoryIn.mutate(
        { warehouseId, quantities: { [cylinderType]: quantity } },
        {
          onSuccess: () => {
            toast.success(t("Stock updated."));
            reset();
            setOpen(false);
          },
        },
      );
    } else {
      if (!fromWarehouseId || !warehouseId) {
        toast.error(t("Select both warehouses."));
        return;
      }
      if (exceedsSourceStock) {
        toast.error(t("{{stock}} × {{type}}kg available at the source warehouse.", { stock: sourceStock, type: cylinderType }));
        return;
      }
      transfer.mutate(
        { warehouseId: fromWarehouseId, toWarehouseId: warehouseId, filled: { [cylinderType]: quantity } },
        {
          onSuccess: () => {
            toast.success(t("Stock transferred."));
            reset();
            setOpen(false);
          },
        },
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PackagePlus className="mr-1 h-4 w-4" /> {t("Restock")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("Restock")} {cylinderType}kg
          </DialogTitle>
        </DialogHeader>
        <Tabs value={mode} onValueChange={(v) => setMode(v as "factory" | "transfer")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="factory">{t("Refill from Factory")}</TabsTrigger>
            <TabsTrigger value="transfer">{t("Transfer Between Warehouses")}</TabsTrigger>
          </TabsList>
          <TabsContent value="factory" className="space-y-4 pt-4">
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
              {targetWarehouse && (
                <StockLine
                  label={t("Currently in this warehouse")}
                  before={targetStock}
                  after={targetStock + quantity}
                />
              )}
            </div>
          </TabsContent>
          <TabsContent value="transfer" className="space-y-4 pt-4">
            <div className="space-y-1.5">
              <Label>{t("From warehouse")}</Label>
              <Select value={fromWarehouseId} onValueChange={setFromWarehouseId}>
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
              {sourceWarehouse && (
                <StockLine
                  label={t("Available to transfer")}
                  before={sourceStock}
                  after={sourceStock - quantity}
                  warn={exceedsSourceStock}
                />
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{t("To warehouse")}</Label>
              <Select value={warehouseId} onValueChange={setWarehouseId}>
                <SelectTrigger>
                  <SelectValue placeholder={t("Select a warehouse")} />
                </SelectTrigger>
                <SelectContent>
                  {toWarehouseOptions.map((w) => (
                    <SelectItem key={w._id} value={w._id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {targetWarehouse && (
                <StockLine
                  label={t("Currently in this warehouse")}
                  before={targetStock}
                  after={targetStock + quantity}
                />
              )}
            </div>
          </TabsContent>
        </Tabs>
        <div className="space-y-1.5">
          <Label htmlFor="restock-qty">
            {t("Quantity")} ({cylinderType}kg)
          </Label>
          <Input
            id="restock-qty"
            type="number"
            min={0}
            value={quantity || ""}
            onChange={(e) => setQuantity(Number(e.target.value) || 0)}
          />
        </div>
        <DialogFooter>
          <Button onClick={handleSave} disabled={isPending}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StockLine({
  label,
  before,
  after,
  warn,
}: {
  label: string;
  before: number;
  after: number;
  warn?: boolean;
}) {
  return (
    <p className={`flex items-center gap-1.5 text-xs ${warn ? "text-destructive" : "text-muted-foreground"}`}>
      <WarehouseIcon className="h-3 w-3 shrink-0" />
      <span>{label}:</span>
      <span className="font-medium">{before}</span>
      <ArrowRight className="h-3 w-3 shrink-0" />
      <span className="font-medium">{after}</span>
    </p>
  );
}
