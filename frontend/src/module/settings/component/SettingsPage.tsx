"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useChangePasswordApi } from "@/hooks/api/users/useChangePasswordApi";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { AgencyConfigForm } from "./AgencyConfigForm";
import { BrandingSettings } from "./BrandingSettings";

export function SettingsPage() {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasWhiteLabel = agencyConfig?.features.whiteLabel ?? false;
  const changePassword = useChangePasswordApi();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("Settings")}</h1>
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t("General")}</TabsTrigger>
          {hasWhiteLabel && <TabsTrigger value="branding">{t("Branding")}</TabsTrigger>}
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
        <TabsContent value="account" className="pt-4">
          <ChangePasswordForm onSubmit={changePassword.mutate} isPending={changePassword.isPending} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
