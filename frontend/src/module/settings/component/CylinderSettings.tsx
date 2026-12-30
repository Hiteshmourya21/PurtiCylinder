"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration } from "@/types";
import { formatMoney } from "@/utils/format";
import { useSaveSetting } from "../hooks/useSaveSetting";
import { InputRow, SettingsGroup } from "./SettingsRows";

export function CylinderSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const { cylinderTypes, defaultCylinderPrices: prices } = config.businessConfig;

  return (
    <div className="space-y-4">
      <SettingsGroup title={t("Price of each size")}>
        {cylinderTypes.map((type) => (
          <InputRow
            key={type}
            title={`${type} kg`}
            detail={prices[type] ? formatMoney(prices[type]) : t("No price yet")}
            value={String(prices[type] ?? "")}
            hint={t("Price in ₹. A customer can have their own price on their page.")}
            inputProps={{ type: "number", inputMode: "decimal", min: 0, step: "any" }}
            toPatch={(text) => {
              const price = Number(text);
              if (text === "" || !(price >= 0)) return t("Enter a price.");
              return { defaultCylinderPrices: { ...prices, [type]: price } };
            }}
          >
            {cylinderTypes.length > 1 && <RemoveSize type={type} cylinderTypes={cylinderTypes} />}
          </InputRow>
        ))}
      </SettingsGroup>
      <AddSize cylinderTypes={cylinderTypes} prices={prices} />
    </div>
  );
}

function RemoveSize({ type, cylinderTypes }: { type: string; cylinderTypes: string[] }) {
  const { t } = useTranslation();
  const { save, isSaving } = useSaveSetting();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" className="h-11 text-destructive">
          {t("Remove this size")}
        </Button>
      }
      title={t("Remove {{type}} kg?", { type })}
      description={t("Nobody can order this size any more. Old orders stay.")}
      confirmLabel={t("Remove")}
      isPending={isSaving}
      onConfirm={(close) => save({ cylinderTypes: cylinderTypes.filter((other) => other !== type) }, close)}
    />
  );
}

function AddSize({ cylinderTypes, prices }: { cylinderTypes: string[]; prices: Record<string, number> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const { save, isSaving } = useSaveSetting();

  function add() {
    const kilos = Number(size);
    if (!(kilos > 0)) return toast.error(t("Enter the size in kg."));
    const type = String(kilos);
    if (cylinderTypes.includes(type)) return toast.error(t("You already have this size."));
    if (price === "" || !(Number(price) >= 0)) return toast.error(t("Enter a price."));
    save(
      { cylinderTypes: [...cylinderTypes, type], defaultCylinderPrices: { ...prices, [type]: Number(price) } },
      () => {
        setOpen(false);
        setSize("");
        setPrice("");
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 w-full text-base">
          <Plus className="mr-1 h-5 w-5" /> {t("Add a size")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Add a size")}</DialogTitle>
        </DialogHeader>
        <form
          id="add-size"
          noValidate
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="new-size">{t("Size (kg)")}</Label>
            <Input
              id="new-size"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={size}
              onChange={(e) => setSize(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-size-price">{t("Price (₹)")}</Label>
            <Input
              id="new-size-price"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        </form>
        <DialogFooter>
          <Button type="submit" form="add-size" className="h-12 text-base" disabled={isSaving}>
            {t("Add")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
