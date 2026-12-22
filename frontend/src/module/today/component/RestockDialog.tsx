"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  PackagePlus,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const toWarehouseOptions =
    warehouses?.filter((w) => w._id !== fromWarehouseId) ?? [];
  const targetWarehouse = warehouses?.find((w) => w._id === warehouseId);
  const sourceWarehouse = warehouses?.find((w) => w._id === fromWarehouseId);
  const targetStock = targetWarehouse?.filledStock[cylinderType] ?? 0;
  const sourceStock = sourceWarehouse?.filledStock[cylinderType] ?? 0;
  const exceedsSourceStock = mode === "transfer" && quantity > sourceStock;


  function reset() {
    setMode("factory");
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
        toast.error(
          t("{{stock}} × {{type}}kg available at the source warehouse.", {
            stock: sourceStock,
            type: cylinderType,
          }),
        );
        return;
      }
      transfer.mutate(
        {
          warehouseId: fromWarehouseId,
          toWarehouseId: warehouseId,
          filled: { [cylinderType]: quantity },
        },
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
      <DialogContent
        className="
    w-[calc(100%-2rem)]
    max-w-lg
    overflow-y-auto
    rounded-2xl
    p-0
  "
      >
        <div className="p-5 pb-4">
          <DialogHeader className="mb-5">
            <DialogTitle className="text-lg font-semibold">
              {t("Restock")} {cylinderType}kg
            </DialogTitle>
          </DialogHeader>

          <Tabs
            value={mode}
            onValueChange={(v) => setMode(v as "factory" | "transfer")}
            className="w-full"
          >
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl p-1">
              <TabsTrigger
                value="factory"
                className="
            min-w-0
            whitespace-normal
            px-2
            py-2.5
            text-center
            text-xs
            leading-4
            sm:text-sm
          "
              >
                {t("Refill from Factory")}
              </TabsTrigger>

              <TabsTrigger
                value="transfer"
                className="
            min-w-0
            whitespace-normal
            px-2
            py-2.5
            text-center
            text-xs
            leading-4
            sm:text-sm
          "
              >
                {t("Transfer Between Warehouses")}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="factory" className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label>{t("Warehouse")}</Label>

                <Select value={warehouseId} onValueChange={setWarehouseId}>
                  <SelectTrigger aria-label={t("Warehouse")} className="h-11 w-full">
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

            <TabsContent value="transfer" className="mt-5 space-y-5">
              <div className="space-y-1.5">
                <Label>{t("From warehouse")}</Label>

                <Select
                  value={fromWarehouseId}
                  onValueChange={(value) => {
                    setFromWarehouseId(value);

                    // Clear destination if it becomes the same warehouse.
                    if (value === warehouseId) {
                      setWarehouseId("");
                    }
                  }}
                >
                  <SelectTrigger aria-label={t("From warehouse")} className="h-11 w-full">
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
                    after={Math.max(0, sourceStock - quantity)}
                    warn={exceedsSourceStock}
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label>{t("To warehouse")}</Label>

                <Select value={warehouseId} onValueChange={setWarehouseId}>
                  <SelectTrigger aria-label={t("To warehouse")} className="h-11 w-full">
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

          <div className="mt-5 space-y-1.5">
            <Label htmlFor="restock-qty">
              {t("Quantity")} ({cylinderType}kg)
            </Label>

            <Input
              id="restock-qty"
              type="number"
              min={0}
              value={quantity || ""}
              onChange={(e) => setQuantity(Number(e.target.value) || 0)}
              className="h-11"
            />
          </div>
        </div>

        <DialogFooter className="border-t bg-muted/30 px-5 py-4">
          <Button
            onClick={handleSave}
            disabled={isPending}
            className="w-full sm:w-auto"
          >
            {isPending ? t("Saving...") : t("Save")}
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
    <div
      className={`flex min-w-0 items-center gap-1.5 pt-0.5 text-xs ${
        warn ? "text-destructive" : "text-muted-foreground"
      }`}
    >
      <WarehouseIcon className="h-3.5 w-3.5 shrink-0" />

      <span className="truncate">{label}:</span>

      <span className="shrink-0 font-medium">{before}</span>

      <ArrowRight className="h-3 w-3 shrink-0" />

      <span className="shrink-0 font-medium">{after}</span>
    </div>
  );
}
