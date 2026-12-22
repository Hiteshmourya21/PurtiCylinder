"use client";

import { CreditCard, PackagePlus } from "lucide-react";
import { SectionPending } from "@/components/SectionPending";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useAgencyUsageApi } from "@/hooks/api/dashboard/useDashboardApi";
import { formatDate, formatMoney } from "@/utils/format";
import {
  KNOWN_LIMIT_KEYS,
  LIMIT_KEY_LABELS,
  KNOWN_FEATURE_KEYS,
  FEATURE_KEY_LABELS,
} from "@/module/platform/plans/constant/planKeys";

// Read-only — an agency admin can see what their plan grants and how close
// they are to each limit, but editing a plan/add-on only happens from the
// utility portal (see module/platform/agencies/component/PlanAssignmentCard.tsx).
function UsageBar({ label, used, limit }: { label: string; used: number; limit: number | undefined }) {
  const { t } = useTranslation();
  const unlimited = limit == null || limit === -1;
  const pct = unlimited || limit === 0 ? 0 : Math.min(100, (used / limit) * 100);
  const overLimit = !unlimited && used > limit;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className={overLimit ? "font-medium text-destructive" : "text-muted-foreground"}>
          {used} / {unlimited ? t("Unlimited") : limit}
        </span>
      </div>
      {!unlimited && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full ${overLimit ? "bg-destructive" : "bg-primary"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function PlanUsagePage() {
  const { t } = useTranslation();
  const { data: agencyConfig, isLoading, refetch } = useAgencyConfigurationApi();
  const { data: usage } = useAgencyUsageApi();

  if (!agencyConfig) return <SectionPending query={{ isLoading, refetch }} />;

  return (
    <div className="space-y-4">
      <PageHeader title={t("My Plan")} description={t("Your current plan, limits, and perks.")} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4" /> {agencyConfig.plan?.name ?? t("No plan assigned")}
          </CardTitle>
        </CardHeader>
        {agencyConfig.plan && (
          <CardContent className="flex flex-wrap gap-6 text-sm">
            <span className="text-muted-foreground">
              {t("Billing Period")}: <span className="font-medium text-foreground">{t(agencyConfig.plan.billingPeriod === "one-time" ? "One time" : agencyConfig.plan.billingPeriod)}</span>
            </span>
            <span className="text-muted-foreground">
              {t("Price")}: <span className="font-medium text-foreground">{formatMoney(agencyConfig.plan.price)}</span>
            </span>
            {!!agencyConfig.plan.maintenancePrice && (
              <span className="text-muted-foreground">
                {t("Yearly maintenance")}:{" "}
                <span className="font-medium text-foreground">{formatMoney(agencyConfig.plan.maintenancePrice)}</span>
                {agencyConfig.maintenanceDueAt &&
                  ` (${t("next due {{date}}", { date: formatDate(agencyConfig.maintenanceDueAt) })})`}
              </span>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Usage & Limits")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {KNOWN_LIMIT_KEYS.map((key) => (
            <UsageBar
              key={key}
              label={t(LIMIT_KEY_LABELS[key])}
              used={usage?.[key] ?? 0}
              limit={agencyConfig.limits[key]}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Features")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {KNOWN_FEATURE_KEYS.map((key) => (
            <div key={key} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <span>{t(FEATURE_KEY_LABELS[key])}</span>
              <Badge variant={agencyConfig.features[key] ? "default" : "secondary"}>
                {agencyConfig.features[key] ? t("Included") : t("Not included")}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PackagePlus className="h-4 w-4" /> {t("Add-ons")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {agencyConfig.activeAddOns.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No add-ons active.")}</p>
          ) : (
            agencyConfig.activeAddOns.map((addOn) => (
              <div key={addOn.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                <span>{addOn.name}</span>
                <span className="text-muted-foreground">
                  {formatMoney(addOn.price)} / {t(addOn.billingPeriod)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
