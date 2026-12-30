"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { GSTIN_PATTERN } from "@/constant/gst";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration, GstConfig } from "@/types";

export function GstSettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const saved = config.businessConfig.gst;
  const updateConfig = useApiMutation<unknown, { gst: GstConfig | null }>({
    method: "PATCH",
    url: API_URLS.agency.updateConfig(),
    invalidateKeys: [["admin", "agency-configuration"], ["orders"]],
  });

  const [enabled, setEnabled] = useState(!!saved);
  const [gstin, setGstin] = useState(saved?.gstin ?? "");
  const [legalName, setLegalName] = useState(saved?.legalName ?? config.agency.name);
  const [address, setAddress] = useState(saved?.address ?? "");
  const [prefix, setPrefix] = useState(saved?.invoicePrefix ?? "INV");
  // Kept as typed. An empty rate must stay empty, never become 0%.
  const [rates, setRates] = useState<Record<string, { hsn: string; ratePercent: string }>>(() =>
    Object.fromEntries(
      (saved?.rates ?? []).map((rate) => [rate.cylinderType, { hsn: rate.hsn, ratePercent: String(rate.ratePercent) }]),
    ),
  );
  const cylinderTypes = config.businessConfig.cylinderTypes;
  const rateOf = (type: string) => rates[type] ?? { hsn: "", ratePercent: "" };

  function findProblem(): string | null {
    if (!GSTIN_PATTERN.test(gstin)) return t("Check the GST number. It has 15 letters and digits.");
    if (!legalName.trim() || !address.trim()) return t("Add the business name and address.");
    if (!/^[A-Z0-9]{1,3}$/.test(prefix)) return t("The invoice prefix must be 1 to 3 letters or digits.");
    for (const type of cylinderTypes) {
      const { hsn, ratePercent } = rateOf(type);
      const rate = Number(ratePercent);
      if (!/^(\d{4}|\d{6}|\d{8})$/.test(hsn) || ratePercent.trim() === "" || !(rate >= 0 && rate <= 100)) {
        return t("Add an HSN code (4, 6 or 8 digits) and a GST rate for the {{type}} kg cylinder.", { type });
      }
    }
    return null;
  }

  function save() {
    const problem = enabled ? findProblem() : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    updateConfig.mutate(
      {
        gst: enabled
          ? {
              gstin,
              legalName: legalName.trim(),
              address: address.trim(),
              invoicePrefix: prefix,
              rates: cylinderTypes.map((type) => ({
                cylinderType: type,
                hsn: rateOf(type).hsn,
                ratePercent: Number(rateOf(type).ratePercent),
              })),
            }
          : null,
      },
      { onSuccess: () => toast.success(t("Settings saved.")) },
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        <Label htmlFor="gst-enabled" className="flex items-center justify-between gap-3">
          <span className="space-y-1">
            <span className="block text-base">{t("Issue GST invoices")}</span>
            <span className="block text-sm font-normal text-muted-foreground">
              {t("For each completed order. The tax is already in your prices.")}
            </span>
          </span>
          <Switch id="gst-enabled" checked={enabled} onCheckedChange={setEnabled} />
        </Label>
        {enabled && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="gstin">{t("GST number (GSTIN)")}</Label>
                <Input
                  id="gstin"
                  value={gstin}
                  maxLength={15}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(e) => setGstin(e.target.value.toUpperCase().trim())}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gst-prefix">{t("Invoice number starts with")}</Label>
                <Input
                  id="gst-prefix"
                  value={prefix}
                  maxLength={3}
                  autoCapitalize="characters"
                  onChange={(e) => setPrefix(e.target.value.toUpperCase().trim())}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gst-name">{t("Business name on your GST registration")}</Label>
              <Input id="gst-name" value={legalName} maxLength={100} onChange={(e) => setLegalName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gst-address">{t("Business address")}</Label>
              <Textarea
                id="gst-address"
                value={address}
                maxLength={250}
                rows={2}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <fieldset className="space-y-3">
              <legend className="font-medium">{t("HSN code and GST rate")}</legend>
              <p className="text-sm text-muted-foreground">
                {t("Ask your accountant for these. Home and commercial cylinders can have different rates.")}
              </p>
              {cylinderTypes.map((type) => (
                <div key={type} className="grid grid-cols-[4rem_1fr_1fr] items-end gap-3">
                  <span className="pb-2 font-medium">{type} kg</span>
                  <div className="space-y-1.5">
                    <Label htmlFor={`hsn-${type}`}>{t("HSN code")}</Label>
                    <Input
                      id={`hsn-${type}`}
                      inputMode="numeric"
                      maxLength={8}
                      value={rateOf(type).hsn}
                      onChange={(e) =>
                        setRates({ ...rates, [type]: { ...rateOf(type), hsn: e.target.value.replace(/\D/g, "") } })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`rate-${type}`}>{t("GST rate")} (%)</Label>
                    <Input
                      id={`rate-${type}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step="any"
                      value={rateOf(type).ratePercent}
                      onChange={(e) => setRates({ ...rates, [type]: { ...rateOf(type), ratePercent: e.target.value } })}
                    />
                  </div>
                </div>
              ))}
            </fieldset>
          </>
        )}
        {(enabled || saved) && (
          <Button className="h-12 text-base max-sm:w-full" onClick={save} disabled={updateConfig.isPending}>
            {t("Save GST details")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
