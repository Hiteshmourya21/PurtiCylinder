"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { QuantityStepper } from "@/components/QuantityStepper";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useSettleHandoverApi } from "@/hooks/api/dayClose/useDayCloseApi";
import { useWarehousesListApi } from "@/hooks/api/warehouses/useWarehousesApi";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { formatCylinderMap, formatMoney } from "@/utils/format";
import type { DayCloseAgent, NoteCount } from "@/types";
import { cashDifference, sumNotes } from "../util/notes";
import { CashMatchNote } from "./CashMatch";
import { NoteCounter } from "./NoteCounter";

export function SettleDialog({ row }: { row: DayCloseAgent }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={row.waiting ? "default" : "outline"}>{t("Count and settle")}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("Count and settle")}</DialogTitle>
          <DialogDescription>{row.agent.name}</DialogDescription>
        </DialogHeader>
        {/* Unmounted with the dialog, so each opening starts from the latest count. */}
        <SettleForm row={row} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SettleForm({ row, onDone }: { row: DayCloseAgent; onDone: () => void }) {
  const { t } = useTranslation();
  const { data: warehouses } = useWarehousesListApi();
  const settle = useSettleHandoverApi();
  const [notes, setNotes] = useState<NoteCount>(row.waiting?.declaredNotes ?? {});
  const [reason, setReason] = useState("");
  const [empties, setEmpties] = useState<Record<string, number>>(row.emptyInventory);
  const [chosenWarehouse, setChosenWarehouse] = useState("");

  const active = (warehouses ?? []).filter((warehouse) => warehouse.isActive);
  const warehouseId = chosenWarehouse || (active.find((w) => w.isDefault) ?? active[0])?._id || "";
  const counted = sumNotes(notes);
  const differs = cashDifference(counted, row.cash) !== 0;
  const emptyTypes = Object.keys(row.emptyInventory).filter((type) => row.emptyInventory[type] > 0);
  const hasEmpties = totalCylinders(empties) > 0;

  function handleSettle() {
    settle.mutate(
      {
        agentId: row.agent._id,
        expectedCash: row.cash,
        notes,
        ...(differs ? { reason: reason.trim() } : {}),
        ...(hasEmpties ? { empties, warehouseId } : {}),
      },
      {
        onSuccess: () => {
          toast.success(t("{{agent}} is settled.", { agent: row.agent.name }));
          onDone();
        },
      },
    );
  }

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3">
        <div>
          <dt className="text-muted-foreground">{t("Expected cash")}</dt>
          <dd className="font-heading text-xl font-bold tabular-nums">{formatMoney(row.cash)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("Agent counted")}</dt>
          <dd className="font-heading text-xl font-bold tabular-nums">
            {row.waiting?.declaredCash != null ? formatMoney(row.waiting.declaredCash) : t("Not sent")}
          </dd>
        </div>
      </dl>

      <NoteCounter notes={notes} onChange={setNotes} />
      <CashMatchNote counted={counted} expected={row.cash} />

      {differs && (
        <div className="space-y-1.5">
          <Label htmlFor="difference-reason">{t("Reason for the difference")}</Label>
          <Textarea
            id="difference-reason"
            rows={2}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("For example: paid for fuel")}
          />
        </div>
      )}

      {emptyTypes.length > 0 && (
        <div>
          <p className="font-medium">{t("Empties given back")}</p>
          <div className="divide-y">
            {emptyTypes.map((type) => (
              <QuantityStepper
                key={type}
                type={type}
                value={empties[type] ?? 0}
                max={row.emptyInventory[type]}
                hint={t("{{count}} on the truck", { count: row.emptyInventory[type] })}
                onChange={(next) => setEmpties((prev) => ({ ...prev, [type]: next }))}
              />
            ))}
          </div>
          {hasEmpties && active.length > 1 && (
            <div className="space-y-1.5 pt-1">
              <Label htmlFor="empties-warehouse">{t("Warehouse")}</Label>
              <Select value={warehouseId} onValueChange={setChosenWarehouse}>
                <SelectTrigger id="empties-warehouse" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {active.map((warehouse) => (
                    <SelectItem key={warehouse._id} value={warehouse._id}>
                      {warehouse.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}

      {totalCylinders(row.filledInventory) > 0 && (
        <p className="text-muted-foreground">
          {t("Filled cylinders still on the truck: {{quantity}}", {
            quantity: formatCylinderMap(row.filledInventory),
          })}
        </p>
      )}

      <DialogFooter className="sm:items-center">
        {differs && !reason.trim() && (
          <p className="text-sm text-muted-foreground max-sm:text-center sm:mr-auto">
            {t("Write a reason for the difference first.")}
          </p>
        )}
        <Button
          size="lg"
          disabled={settle.isPending || (differs && !reason.trim()) || (hasEmpties && !warehouseId)}
          onClick={handleSettle}
        >
          {t("Settle {{amount}}", { amount: formatMoney(counted) })}
        </Button>
      </DialogFooter>
    </>
  );
}
