"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { AgencyConfigForm } from "./AgencyConfigForm";
import { DailySummarySettings } from "./DailySummarySettings";
import { GstSettings } from "./GstSettings";
import { BrandingSettings } from "./BrandingSettings";
import { OrderQrCard } from "./OrderQrCard";
import { ShiftsSettings } from "./ShiftsSettings";

export function SettingsPage() {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasWhiteLabel = agencyConfig?.features.whiteLabel ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Settings")}
        description={t("How your agency works.")}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/setup">{t("Setup guide")}</Link>
          </Button>
        }
      />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t("General")}</TabsTrigger>
          {hasWhiteLabel && <TabsTrigger value="branding">{t("Branding")}</TabsTrigger>}
          {hasManagingPro && <TabsTrigger value="shifts">{t("Shifts")}</TabsTrigger>}
        </TabsList>
        <TabsContent value="general" className="space-y-4 pt-4">
          <AgencyConfigForm />
          {agencyConfig && <GstSettings config={agencyConfig} />}
          {agencyConfig && <DailySummarySettings config={agencyConfig} />}
          {agencyConfig && <OrderQrCard agencyName={agencyConfig.agency.name} />}
        </TabsContent>
        {hasWhiteLabel && (
          <TabsContent value="branding" className="pt-4">
            <BrandingSettings />
          </TabsContent>
        )}
        {hasManagingPro && (
          <TabsContent value="shifts" className="pt-4">
            <ShiftsSettings />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
