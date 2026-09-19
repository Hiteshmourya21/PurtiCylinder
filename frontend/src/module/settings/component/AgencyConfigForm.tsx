"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CylinderQuantityFields } from "@/components/CylinderQuantityFields";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { AgencyConfiguration } from "@/types";

export function AgencyConfigForm() {
  const { t } = useTranslation();
  const { data, isLoading } = useAgencyConfigurationApi();
  const updateConfig = useApiMutation<AgencyConfiguration["businessConfig"], Record<string, unknown>>({
    method: "PATCH",
    url: API_URLS.agency.updateConfig(),
    invalidateKeys: [["admin", "agency-configuration"]],
  });

  const [cylinderTypesInput, setCylinderTypesInput] = useState("");
  const [defaultPrices, setDefaultPrices] = useState<Record<string, number>>({});
  const [defaultUdharLimit, setDefaultUdharLimit] = useState(0);
  const [slaMinutes, setSlaMinutes] = useState({ enabled: true, normal: 240, high: 120, urgent: 60 });

  useEffect(() => {
    // Deliberate: seeding editable local form state once server data arrives
    // isn't avoidable without a full remount-by-key, and there's no infinite
    // loop risk since `data` only changes when the query result changes.
    if (data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCylinderTypesInput(data.businessConfig.cylinderTypes.join(", "));
      setDefaultPrices(data.businessConfig.defaultCylinderPrices);
      setDefaultUdharLimit(data.businessConfig.defaultUdharLimit);
      setSlaMinutes(data.businessConfig.defaultSlaMinutes ?? { enabled: true, normal: 240, high: 120, urgent: 60 });
    }
  }, [data]);

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!data) return null;

  const hasUdhar = data.features.udharManagement ?? true;
  const hasDeliveryPro = data.features.deliveryPro ?? false;

  const cylinderTypes = cylinderTypesInput
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  function handleSave() {
    updateConfig.mutate(
      {
        cylinderTypes,
        defaultCylinderPrices: defaultPrices,
        defaultUdharLimit,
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
          {t("These apply agency-wide — no code change needed to onboard a different cylinder lineup.")}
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
