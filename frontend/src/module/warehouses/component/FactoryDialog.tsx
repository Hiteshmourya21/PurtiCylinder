"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Choices } from "@/components/Choices";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useCylinderOverviewApi } from "@/hooks/api/cylinderStock/useCylinderStockApi";
import { useFactoryTradeApi, type FactoryTrade } from "@/hooks/api/warehouses/useWarehousesApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import { useAppSelector } from "@/redux/hooks";
import type { Warehouse } from "@/types";
import { formatMoney } from "@/utils/format";

type MoneyField = "cylinderCost" | "gasCost" | "otherCost" | "refund";

// English keys, translated where they are shown.
const MONEY_LABEL: Record<MoneyField, string> = {
  cylinderCost: "Price of the cylinders (one time)",
  gasCost: "Gas",
  otherCost: "Other charges",
  refund: "Money the factory paid back",
};

export const FACTORY_TRADES: Record<FactoryTrade, { title: string; text: string; money: MoneyField[] }> = {
  buy: {
    title: "Buy new cylinders",
    text: "You own more cylinders from now on.",
    money: ["cylinderCost", "gasCost", "otherCost"],
  },
  out: {
    title: "Send empties for refill",
    text: "They stay yours. They show as at the factory until they come back.",
    money: [],
  },
  in: { title: "Receive refilled cylinders", text: "Filled cylinders that came from the factory.", money: ["gasCost", "otherCost"] },
  faulty: { title: "Send faulty to factory", text: "They show as at the factory until they come back.", money: [] },
  giveBack: {
    title: "Give cylinders back",
    text: "Empties you don't need any more. They are no longer yours.",
    money: ["refund"],
  },
};

/** Everything that goes to the factory or comes from it. Mounted only while open. */
export function FactoryDialog({
  warehouse,
  trade,
  onClose,
}: {
  warehouse: Warehouse;
  trade: FactoryTrade;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { title, text, money } = FACTORY_TRADES[trade];
  const isOwner = useAppSelector((state) => state.adminUser.user?.role) === "admin";
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const { data: overview } = useCylinderOverviewApi();
  const save = useFactoryTradeApi(trade);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [amounts, setAmounts] = useState<Partial<Record<MoneyField, string>>>({});
  const [arriveAs, setArriveAs] = useState<"filled" | "empty">("filled");
  const [note, setNote] = useState("");

  const atFactory = (type: string) => overview?.types.find((row) => row.type === type)?.factory ?? 0;
  const hintFor = (type: string) => {
    if (trade === "buy") return undefined;
    if (trade === "in") return t("{{count}} at the factory", { count: atFactory(type) });
    const stock = trade === "faulty" ? warehouse.faultyStock : warehouse.emptyStock;
    return t("{{count}} here", { count: stock?.[type] ?? 0 });
  };
  const notSentBefore =
    trade === "in" && !!overview && Object.entries(quantities).some(([type, quantity]) => quantity > atFactory(type));
  // Only the owner enters money.
  const fields = isOwner ? money : [];
  const total = fields.reduce((sum, field) => sum + (Number(amounts[field]) || 0), 0);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate(
      {
        warehouseId: warehouse._id,
        quantities,
        ...Object.fromEntries(fields.filter((field) => Number(amounts[field]) > 0).map((field) => [field, Number(amounts[field])])),
        ...(trade === "buy" ? { arriveAs } : {}),
        ...(money.length > 0 && note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.success(t("Stock updated."));
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(title)}</DialogTitle>
          <DialogDescription>
            {warehouse.name} · {t(text)}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <CylinderQuantityFields
            cylinderTypes={agencyConfig?.businessConfig.cylinderTypes ?? []}
            values={quantities}
            onChange={setQuantities}
            hintFor={hintFor}
          />
          {notSentBefore && (
            <p role="status" className="rounded-lg bg-warn-bg p-3 text-sm text-warn">
              {t("More than you sent from here. The extra ones are added to what you own.")}
            </p>
          )}
          {trade === "buy" && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">{t("How do they arrive?")}</legend>
              <Choices
                idPrefix="arrive"
                twoColumns
                value={arriveAs}
                onChange={setArriveAs}
                options={[
                  { value: "filled", label: "Filled" },
                  { value: "empty", label: "Empty" },
                ]}
              />
            </fieldset>
          )}
          {fields.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <div key={field} className="space-y-1.5">
                  <Label htmlFor={`trade-${field}`}>{t(MONEY_LABEL[field])} (₹)</Label>
                  <Input
                    id={`trade-${field}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100_000_000}
                    step="0.01"
                    value={amounts[field] ?? ""}
                    onChange={(event) => setAmounts({ ...amounts, [field]: event.target.value })}
                  />
                </div>
              ))}
            </div>
          )}
          {money.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="trade-note">{t("Note")}</Label>
              <Input id="trade-note" maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
            </div>
          )}
          {total > 0 && (
            <p className="rounded-lg bg-muted/50 p-3 text-sm">
              <b className="tabular-nums">{formatMoney(total)}</b>{" "}
              {t("is added to Expenses by itself. Don't add it there again.")}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={save.isPending || totalCylinders(quantities) <= 0}>
              {t("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
