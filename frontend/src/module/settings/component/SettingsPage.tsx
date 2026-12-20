"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useChangePasswordApi } from "@/hooks/api/users/useChangePasswordApi";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { AgencyConfigForm } from "./AgencyConfigForm";
import { BrandingSettings } from "./BrandingSettings";
import { ShiftsSettings } from "./ShiftsSettings";

export function SettingsPage() {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasWhiteLabel = agencyConfig?.features.whiteLabel ?? false;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const changePassword = useChangePasswordApi();

  return (
    <div className="space-y-4">
      <PageHeader title={t("Settings")} description={t("How your agency works, and your own login.")} />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t("General")}</TabsTrigger>
          {hasWhiteLabel && <TabsTrigger value="branding">{t("Branding")}</TabsTrigger>}
          {hasManagingPro && <TabsTrigger value="shifts">{t("Shifts")}</TabsTrigger>}
          <TabsTrigger value="account">{t("Account")}</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="pt-4">
          <AgencyConfigForm />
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
        <TabsContent value="account" className="pt-4">
          <ChangePasswordForm onSubmit={changePassword.mutate} isPending={changePassword.isPending} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
