"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { UpiPayment } from "@/components/UpiPayment";
import { UPI_ID_PATTERN } from "@/utils/upi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration, ExtraLoadMode } from "@/types";

const EXTRA_LOAD_OPTIONS: { value: ExtraLoadMode; label: string; description: string }[] = [
  { value: "off", label: "Exact order only", description: "The agent can load only what the order says." },
  {
    value: "approval",
    label: "Agent asks, you approve",
    description: "You, or a manager with permission, approve the extra number first.",
  },
  { value: "allowed", label: "Agent decides", description: "The agent can load extra without asking." },
];

export function AgencyConfigForm() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useAgencyConfigurationApi();
  const updateConfig = useApiMutation<AgencyConfiguration["businessConfig"], Record<string, unknown>>({
    method: "PATCH",
    url: API_URLS.agency.updateConfig(),
    invalidateKeys: [["admin", "agency-configuration"]],
  });

  const [cylinderTypesInput, setCylinderTypesInput] = useState("");
  const [defaultPrices, setDefaultPrices] = useState<Record<string, number>>({});
  const [defaultUdharLimit, setDefaultUdharLimit] = useState(0);
  const [slaMinutes, setSlaMinutes] = useState({ enabled: true, normal: 240, high: 120, urgent: 60 });

  const [extraLoadMode, setExtraLoadMode] = useState<ExtraLoadMode>("off");

  const [agentsCanTakeOrders, setAgentsCanTakeOrders] = useState(false);

  const [upiId, setUpiId] = useState("");
  const [upiPayeeName, setUpiPayeeName] = useState("");

  useEffect(() => {
    // Deliberate: seeding editable local form state once server data arrives
    // isn't avoidable without a full remount-by-key, and there's no infinite
    // loop risk since `data` only changes when the query result changes.
    if (data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCylinderTypesInput(data.businessConfig.cylinderTypes.join(", "));
      setDefaultPrices(data.businessConfig.defaultCylinderPrices);
      setDefaultUdharLimit(data.businessConfig.defaultUdharLimit);
      setUpiId(data.businessConfig.upiId ?? "");
      setUpiPayeeName(data.businessConfig.upiPayeeName ?? "");
      setExtraLoadMode(data.businessConfig.extraLoadMode ?? "off");
      setAgentsCanTakeOrders(data.businessConfig.agentsCanTakeOrders ?? false);
      setSlaMinutes(data.businessConfig.defaultSlaMinutes ?? { enabled: true, normal: 240, high: 120, urgent: 60 });
    }
  }, [data]);

  if (!data) return <SectionPending query={{ isLoading, refetch }} />;

  const hasUdhar = data.features.udharManagement ?? true;
  const hasDeliveryPro = data.features.deliveryPro ?? false;

  const cylinderTypes = cylinderTypesInput
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const cleanUpiId = upiId.trim();
  const isUpiIdValid = cleanUpiId === "" || UPI_ID_PATTERN.test(cleanUpiId);

  function handleSave() {
    if (!isUpiIdValid) {
      toast.error(t("Check the UPI ID. It looks like name@bank."));
      return;
    }
    updateConfig.mutate(
      {
        cylinderTypes,
        defaultCylinderPrices: defaultPrices,
        defaultUdharLimit,
        extraLoadMode,
        agentsCanTakeOrders,
        upiId: cleanUpiId || null,
        upiPayeeName: upiPayeeName.trim() || null,
        ...(hasDeliveryPro ? { defaultSlaMinutes: slaMinutes } : {}),
      },
      { onSuccess: () => toast.success(t("Settings saved.")) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Agency Settings")}</CardTitle>
        <CardDescription>
          {t("These apply to your whole agency.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-1.5">
          <Label htmlFor="cylinder-types">{t("Cylinder types (kg, comma-separated)")}</Label>
          <Input
            id="cylinder-types"
            value={cylinderTypesInput}
            onChange={(e) => setCylinderTypesInput(e.target.value)}
            placeholder="14.2, 19, 5"
          />
        </div>

        <div className="space-y-1.5">
          <Label>{t("Default price per cylinder type")}</Label>
          <CylinderQuantityFields
            cylinderTypes={cylinderTypes}
            values={defaultPrices}
            onChange={setDefaultPrices}
            unitLabel="₹"
          />
        </div>

        {hasUdhar && (
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="default-udhar">{t("Default udhar limit for new customers")}</Label>
            <Input
              id="default-udhar"
              type="number"
              min={0}
              value={defaultUdharLimit}
              onChange={(e) => setDefaultUdharLimit(Number(e.target.value) || 0)}
            />
          </div>
        )}

        <fieldset className="space-y-3">
          <legend className="font-medium">{t("Collect payments by UPI")}</legend>
          <p className="text-sm text-muted-foreground">
            {t("Agents and customers see a QR code that pays straight into your account. CylinderKhata charges nothing and can't see if a payment went through.")}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="upi-id">{t("Your UPI ID")}</Label>
              <Input
                id="upi-id"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@bank"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={!isUpiIdValid || undefined}
                aria-describedby={isUpiIdValid ? undefined : "upi-id-hint"}
              />
              {!isUpiIdValid && (
                <p id="upi-id-hint" className="text-sm text-destructive">
                  {t("Check the UPI ID. It looks like name@bank.")}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="upi-name">{t("Name on the account (optional)")}</Label>
              <Input
                id="upi-name"
                value={upiPayeeName}
                maxLength={50}
                onChange={(e) => setUpiPayeeName(e.target.value)}
                placeholder={data.agency.name}
              />
            </div>
          </div>
          {cleanUpiId && isUpiIdValid && (
            <div className="max-w-xs space-y-3 rounded-xl border p-4">
              <UpiPayment upiId={cleanUpiId} payeeName={upiPayeeName.trim() || data.agency.name} />
              <p className="text-center text-sm text-muted-foreground">
                {t("Before you save, scan this with your phone and check that it shows your own account.")}
              </p>
            </div>
          )}
        </fieldset>

        <div className="flex max-w-md items-center justify-between gap-3">
          <div>
            <Label htmlFor="agents-take-orders">{t("Agents can take orders themselves")}</Label>
            <p id="agents-take-orders-hint" className="text-xs text-muted-foreground">
              {t("An agent can take an order that no agent has yet, from Nearby Orders. You get a notification, and can give the order to someone else.")}
            </p>
          </div>
          <Switch
            id="agents-take-orders"
            aria-describedby="agents-take-orders-hint"
            checked={agentsCanTakeOrders}
            onCheckedChange={setAgentsCanTakeOrders}
          />
        </div>

        <div className="space-y-2">
          <Label>{t("When an agent loads more than the order")}</Label>
          <RadioGroup value={extraLoadMode} onValueChange={(v) => setExtraLoadMode(v as ExtraLoadMode)}>
            {EXTRA_LOAD_OPTIONS.map((option) => (
              <div key={option.value} className="flex items-start gap-2">
                <RadioGroupItem id={`extra-load-${option.value}`} value={option.value} className="mt-0.5" />
                <Label htmlFor={`extra-load-${option.value}`} className="block space-y-0.5 font-normal">
                  <span className="block font-medium">{t(option.label)}</span>
                  <span className="block text-xs text-muted-foreground">{t(option.description)}</span>
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        {hasDeliveryPro && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 max-w-md">
              <div>
                <Label htmlFor="sla-enabled">{t("Enable delivery SLA deadlines")}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("When off, no promised-delivery deadline or delay is ever computed for new assignments.")}
                </p>
              </div>
              <Switch
                id="sla-enabled"
                checked={slaMinutes.enabled}
                onCheckedChange={(checked) => setSlaMinutes({ ...slaMinutes, enabled: checked })}
              />
            </div>

            {slaMinutes.enabled && (
              <div className="space-y-1.5">
                <Label>{t("SLA — minutes from assignment to promised delivery")}</Label>
                <div className="grid max-w-md grid-cols-3 gap-3">
                  {(["normal", "high", "urgent"] as const).map((priority) => (
                    <div key={priority} className="space-y-1">
                      <Label htmlFor={`sla-${priority}`} className="text-xs font-normal text-muted-foreground">
                        {t(priority)}
                      </Label>
                      <Input
                        id={`sla-${priority}`}
                        type="number"
                        min={1}
                        value={slaMinutes[priority]}
                        onChange={(e) => setSlaMinutes({ ...slaMinutes, [priority]: Number(e.target.value) || 1 })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <Button onClick={handleSave} disabled={updateConfig.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
