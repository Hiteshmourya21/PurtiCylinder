"use client";

import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useUpdateAgencyConfigApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { AgencyConfiguration, Locale } from "@/types";

const OPTIONS: { value: "off" | Locale; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "en", label: "In English" },
  { value: "hi", label: "In Hindi" },
];

export function DailySummarySettings({ config }: { config: AgencyConfiguration }) {
  const { t } = useTranslation();
  const update = useUpdateAgencyConfigApi();
  const saved = config.businessConfig.dailySummaryEmail ?? "off";
  // While saving, what was tapped is shown. If saving fails, it goes back.
  const pending = update.isPending ? (update.variables?.dailySummaryEmail ?? "off") : null;

  function handleChange(value: string) {
    update.mutate(
      { dailySummaryEmail: value === "off" ? null : (value as Locale) },
      { onSuccess: () => toast.success(t("Settings saved.")) },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Daily summary by email")}</CardTitle>
        <CardDescription>
          {t("Every morning you get yesterday's deliveries, money received, new udhar and low stock. Nothing is sent after a day without work.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <RadioGroup
          aria-label={t("Daily summary by email")}
          value={pending ?? saved}
          onValueChange={handleChange}
          disabled={update.isPending}
        >
          {OPTIONS.map(({ value, label }) => (
            <div key={value} className="flex min-h-11 items-center gap-2">
              <RadioGroupItem id={`daily-summary-${value}`} value={value} />
              <Label htmlFor={`daily-summary-${value}`} className="flex-1 py-3">
                {t(label)}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <p className="text-sm text-muted-foreground">{t("It goes to the owner's email address.")}</p>
      </CardContent>
    </Card>
  );
}
