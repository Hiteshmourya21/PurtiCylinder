"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { AgencyConfigForm } from "./AgencyConfigForm";
import { BrandingSettings } from "./BrandingSettings";

export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("Settings")}</h1>
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t("General")}</TabsTrigger>
          <TabsTrigger value="branding">{t("Branding")}</TabsTrigger>
        </TabsList>
        <TabsContent value="general" className="pt-4">
          <AgencyConfigForm />
        </TabsContent>
        <TabsContent value="branding" className="pt-4">
          <BrandingSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
