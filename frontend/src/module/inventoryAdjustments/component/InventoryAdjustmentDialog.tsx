"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { useCreateInventoryAdjustmentApi } from "@/hooks/api/inventoryAdjustments/useInventoryAdjustmentsApi";
import type { InventoryAdjustmentTargetType } from "@/types";

function nonZero(values: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== 0));
}

// Delivery Pro — admin manual inventory correction for a delivery agent's
// truck or a customer's home stock. Reuses the existing per-cylinder-type
// input pattern (CylinderQuantityFields) rather than a bespoke form; always
// shows a Current/Adjustment/Result preview and a confirmation warning
// before the mutation, and requires a reason. See §14-18 of the 2026-09-18
// expansion brief.
export function InventoryAdjustmentDialog({
  targetUserId,
  targetType,
  currentFilled,
  currentEmpty,
}: {
  targetUserId: string;
  targetType: InventoryAdjustmentTargetType;
  currentFilled: Record<string, number>;
  currentEmpty: Record<string, number>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [stockType, setStockType] = useState<"filled" | "empty">("filled");
  const [filledDelta, setFilledDelta] = useState<Record<string, number>>({});
  const [emptyDelta, setEmptyDelta] = useState<Record<string, number>>({});
  const [adjustWarehouse, setAdjustWarehouse] = useState(false);
  const [warehouseId, setWarehouseId] = useState("");
  const [reason, setReason] = useState("");

  const { data: agencyConfig } = useAgencyConfigurationApi();
  const cylinderTypes = agencyConfig?.businessConfig.cylinderTypes ?? [];
  const { data: warehouses } = useWarehousesListApi();
  const createAdjustment = useCreateInventoryAdjustmentApi();

  const current = stockType === "filled" ? currentFilled : currentEmpty;
  const delta = stockType === "filled" ? filledDelta : emptyDelta;
  const setDelta = stockType === "filled" ? setFilledDelta : setEmptyDelta;
  const previewRows = Object.entries(nonZero({ ...filledDelta, ...emptyDelta })).length;

  function handleSubmit() {
    if (!reason.trim()) {
      toast.error(t("A reason is required."));
      return;
    }
    if (adjustWarehouse && !warehouseId) {
      toast.error(t("Select a warehouse to offset this adjustment against."));
      return;
    }
    createAdjustment.mutate(
      {
        targetUserId,
        filledDelta: nonZero(filledDelta),
        emptyDelta: nonZero(emptyDelta),
        reason: reason.trim(),
        adjustWarehouse,
        warehouseId: adjustWarehouse ? warehouseId : undefined,
      },
      {
        onSuccess: () => {
          toast.success(t("Inventory adjusted."));
          setFilledDelta({});
          setEmptyDelta({});
          setReason("");
          setAdjustWarehouse(false);
          setOpen(false);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Wrench className="mr-1 h-4 w-4" />
          {targetType === "agent" ? t("Adjust Truck Inventory") : t("Adjust Inventory")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {targetType === "agent" ? t("Adjust Agent Truck Inventory") : t("Adjust Customer Inventory")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="text-sm">{t("Inventory impact")}</AlertTitle>
            <AlertDescription className="text-xs">
              {t(
                "This adjustment will update the agency's inventory records. Make sure the quantity entered reflects a real physical stock change.",
              )}
            </AlertDescription>
          </Alert>

          <Tabs value={stockType} onValueChange={(v) => setStockType(v as "filled" | "empty")}>
            <TabsList>
              <TabsTrigger value="filled">{t("Filled")}</TabsTrigger>
              <TabsTrigger value="empty">{t("Empty")}</TabsTrigger>
            </TabsList>
            <TabsContent value={stockType} className="pt-3">
              <CylinderQuantityFields
                cylinderTypes={cylinderTypes}
                values={delta}
                onChange={setDelta}
                allowNegative
                hintFor={(type) => t("{{count}} currently held", { count: current[type] ?? 0 })}
              />
            </TabsContent>
          </Tabs>

          {previewRows > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Cylinder Type")}</TableHead>
                  <TableHead className="text-right">{t("Current")}</TableHead>
                  <TableHead className="text-right">{t("Adjustment")}</TableHead>
                  <TableHead className="text-right">{t("Result")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(nonZero(filledDelta)).map(([type, d]) => (
                  <TableRow key={`filled-${type}`}>
                    <TableCell>{type}kg ({t("filled")})</TableCell>
                    <TableCell label={t("Current")} className="text-right">{currentFilled[type] ?? 0}</TableCell>
                    <TableCell label={t("Adjustment")} className="text-right">{d > 0 ? `+${d}` : d}</TableCell>
                    <TableCell label={t("Result")} className="text-right font-medium">{(currentFilled[type] ?? 0) + d}</TableCell>
                  </TableRow>
                ))}
                {Object.entries(nonZero(emptyDelta)).map(([type, d]) => (
                  <TableRow key={`empty-${type}`}>
                    <TableCell>{type}kg ({t("empty")})</TableCell>
                    <TableCell label={t("Current")} className="text-right">{currentEmpty[type] ?? 0}</TableCell>
                    <TableCell label={t("Adjustment")} className="text-right">{d > 0 ? `+${d}` : d}</TableCell>
                    <TableCell label={t("Result")} className="text-right font-medium">{(currentEmpty[type] ?? 0) + d}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <div className="space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <Checkbox id="adjust-warehouse" checked={adjustWarehouse} onCheckedChange={(v) => setAdjustWarehouse(v === true)} />
              <Label htmlFor="adjust-warehouse" className="text-sm font-normal">
                {t("Adjust warehouse inventory")}
              </Label>
            </div>
            {adjustWarehouse ? (
              <Select value={warehouseId} onValueChange={setWarehouseId}>
                <SelectTrigger aria-label={t("Select a warehouse")} className="w-full">
                  <SelectValue placeholder={t("Select a warehouse")} />
                </SelectTrigger>
                <SelectContent>
                  {(warehouses ?? []).map((w) => (
                    <SelectItem key={w._id} value={w._id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("Warehouse stock will NOT change — this creates an inventory adjustment on its own.")}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adjustment-reason">{t("Reason")} *</Label>
            <Textarea
              id="adjustment-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("e.g. Physical recount found a discrepancy")}
            />
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSubmit} disabled={createAdjustment.isPending || previewRows === 0}>
            {t("Confirm Adjustment")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
