"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { KNOWN_LIMIT_KEYS, LIMIT_KEY_LABELS, KNOWN_FEATURE_KEYS, FEATURE_KEY_LABELS } from "../constant/planKeys";
import type { PlanFieldsPayload } from "@/hooks/api/platform/usePlansApi";

// Shared body reused by both the standalone Plans page (create/edit dialog)
// and the agency detail page's inline "edit the assigned plan" panel — one
// definition of what a plan's fields are, used in both places.
export function PlanFieldsForm({
  values,
  onChange,
  disableSlug,
}: {
  values: PlanFieldsPayload;
  onChange: (next: PlanFieldsPayload) => void;
  disableSlug?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="plan-name">{t("Name")}</Label>
          <Input
            id="plan-name"
            value={values.name}
            onChange={(e) => onChange({ ...values, name: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="plan-slug">{t("Slug")}</Label>
          <Input
            id="plan-slug"
            value={values.slug}
            disabled={disableSlug}
            onChange={(e) => onChange({ ...values, slug: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t("Billing Period")}</Label>
          <Select
            value={values.billingPeriod}
            onValueChange={(v) => onChange({ ...values, billingPeriod: v as PlanFieldsPayload["billingPeriod"] })}
          >
            <SelectTrigger aria-label={t("Billing Period")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">{t("Monthly")}</SelectItem>
              <SelectItem value="quarterly">{t("Quarterly")}</SelectItem>
              <SelectItem value="annual">{t("Annual")}</SelectItem>
              <SelectItem value="one-time">{t("One time")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="plan-price">{t("Price")}</Label>
          <Input
            id="plan-price"
            type="number"
            min={0}
            value={values.price || ""}
            onChange={(e) => onChange({ ...values, price: Number(e.target.value) || 0 })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="plan-maintenance">{t("Yearly maintenance")}</Label>
          <Input
            id="plan-maintenance"
            type="number"
            min={0}
            placeholder="0"
            value={values.maintenancePrice || ""}
            onChange={(e) => onChange({ ...values, maintenancePrice: Number(e.target.value) || 0 })}
          />
          <p className="text-xs text-muted-foreground">
            {t("Charged each year, starting one year after the agency joins the plan.")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2">
          <Checkbox
            id="plan-default"
            checked={values.isDefault ?? false}
            onCheckedChange={(checked) => onChange({ ...values, isDefault: checked === true })}
          />
          <Label htmlFor="plan-default" className="font-normal">
            {t("Default Plan")}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="plan-active"
            checked={values.isActive ?? true}
            onCheckedChange={(checked) => onChange({ ...values, isActive: checked === true })}
          />
          <Label htmlFor="plan-active" className="font-normal">
            {t("Active")}
          </Label>
        </div>
      </div>

      <div className="space-y-2 rounded-lg border p-4">
        <p className="text-sm font-semibold">{t("Limits")}</p>
        {KNOWN_LIMIT_KEYS.map((key) => {
          const raw = values.limits[key];
          const unlimited = raw == null || raw === -1;
          return (
            <div key={key} className="flex items-center gap-3">
              <span className="w-40 shrink-0 text-sm">{t(LIMIT_KEY_LABELS[key])}</span>
              <Input
                type="number"
                min={0}
                disabled={unlimited}
                value={unlimited ? "" : raw}
                placeholder={t("Unlimited")}
                onChange={(e) =>
                  onChange({ ...values, limits: { ...values.limits, [key]: Number(e.target.value) || 0 } })
                }
              />
              <div className="flex shrink-0 items-center gap-2">
                <Switch
                  checked={unlimited}
                  onCheckedChange={(next) =>
                    onChange({ ...values, limits: { ...values.limits, [key]: next ? -1 : 0 } })
                  }
                />
                <span className="text-xs text-muted-foreground">{t("Unlimited")}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-2 rounded-lg border p-4">
        <p className="text-sm font-semibold">{t("Features")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {KNOWN_FEATURE_KEYS.map((key) => (
            <div key={key} className="flex items-center justify-between gap-3 text-sm">
              <span>{t(FEATURE_KEY_LABELS[key])}</span>
              <Switch
                checked={values.features[key] ?? false}
                onCheckedChange={(checked) =>
                  onChange({ ...values, features: { ...values.features, [key]: checked } })
                }
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
