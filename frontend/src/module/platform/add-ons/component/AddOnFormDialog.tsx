"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCreateAddOnApi, useUpdateAddOnApi, type AddOnFieldsPayload } from "@/hooks/api/platform/useAddOnsApi";
import { KNOWN_ADDON_FEATURE_KEYS, ADDON_FEATURE_KEY_LABELS } from "../constant/addOnFeatureKeys";
import type { AddOn } from "@/types";

const EMPTY_VALUES: AddOnFieldsPayload = {
  name: "",
  slug: "",
  description: "",
  features: [],
  price: 0,
  billingPeriod: "monthly",
  isActive: true,
};

function fromAddOn(addOn: AddOn): AddOnFieldsPayload {
  return {
    name: addOn.name,
    slug: addOn.slug,
    description: addOn.description,
    features: addOn.features,
    price: addOn.price,
    billingPeriod: addOn.billingPeriod,
    isActive: addOn.isActive,
    isPublic: addOn.isPublic ?? false,
  };
}

export function AddOnFormDialog({ addOn }: { addOn?: AddOn }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<AddOnFieldsPayload>(addOn ? fromAddOn(addOn) : EMPTY_VALUES);
  const createAddOn = useCreateAddOnApi();
  const updateAddOn = useUpdateAddOnApi();
  const isPending = createAddOn.isPending || updateAddOn.isPending;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setValues(addOn ? fromAddOn(addOn) : EMPTY_VALUES);
  }

  function handleSave() {
    if (!values.name.trim() || !values.slug.trim()) {
      toast.error(t("Name and slug are required."));
      return;
    }
    if (values.features.length === 0) {
      toast.error(t("Select at least one feature to unlock."));
      return;
    }
    if (addOn) {
      updateAddOn.mutate(
        { id: addOn._id, ...values },
        { onSuccess: () => { toast.success(t("Add-on updated.")); setOpen(false); } },
      );
    } else {
      createAddOn.mutate(values, {
        onSuccess: () => {
          toast.success(t("Add-on created."));
          setOpen(false);
        },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {addOn ? (
          <Button variant="outline" size="sm">
            <Pencil className="mr-1 h-4 w-4" /> {t("Edit")}
          </Button>
        ) : (
          <Button>
            <Plus className="mr-1 h-4 w-4" /> {t("Create Add-on")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{addOn ? t("Edit Add-on") : t("Create Add-on")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="addon-name">{t("Name")}</Label>
              <Input id="addon-name" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addon-slug">{t("Slug")}</Label>
              <Input
                id="addon-slug"
                value={values.slug}
                disabled={!!addOn}
                onChange={(e) => setValues({ ...values, slug: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="addon-description">{t("Description")}</Label>
            <Textarea
              id="addon-description"
              value={values.description}
              onChange={(e) => setValues({ ...values, description: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("Features Unlocked")}</Label>
            <p className="text-xs text-muted-foreground">
              {t("A customer who buys this add-on gets every feature checked here, together — e.g. Delivery Pro can include Live Tracking so it isn't a separate purchase.")}
            </p>
            <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
              {KNOWN_ADDON_FEATURE_KEYS.map((key) => {
                const checked = values.features.includes(key);
                return (
                  <label
                    key={key}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                      checked && "bg-accent/50",
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(next) =>
                        setValues({
                          ...values,
                          features:
                            next === true
                              ? [...values.features, key]
                              : values.features.filter((k) => k !== key),
                        })
                      }
                    />
                    {t(ADDON_FEATURE_KEY_LABELS[key])}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("Billing Period")}</Label>
              <Select
                value={values.billingPeriod}
                onValueChange={(v) => setValues({ ...values, billingPeriod: v as AddOnFieldsPayload["billingPeriod"] })}
              >
                <SelectTrigger aria-label={t("Billing Period")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">{t("Monthly")}</SelectItem>
                  <SelectItem value="quarterly">{t("Quarterly")}</SelectItem>
                  <SelectItem value="annual">{t("Annual")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="addon-price">{t("Price")}</Label>
              <Input
                id="addon-price"
                type="number"
                min={0}
                value={values.price || ""}
                onChange={(e) => setValues({ ...values, price: Number(e.target.value) || 0 })}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="addon-active"
              checked={values.isActive ?? true}
              onCheckedChange={(checked) => setValues({ ...values, isActive: checked === true })}
            />
            <Label htmlFor="addon-active" className="font-normal">
              {t("Active")}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="addon-public"
              checked={values.isPublic ?? false}
              onCheckedChange={(checked) => setValues({ ...values, isPublic: checked === true })}
            />
            <Label htmlFor="addon-public" className="font-normal">
              {t("Show on the website")}
            </Label>
          </div>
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
