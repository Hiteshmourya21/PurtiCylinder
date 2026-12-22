"use client";

import { Lock } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { IntelligenceDashboard } from "./IntelligenceDashboard";
import { ReportGenerator } from "./ReportGenerator";

export function IntelligencePage() {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasIntelligencePro = agencyConfig?.features.intelligencePro ?? false;

  // Defense in depth for direct navigation — the nav item itself is already
  // hidden when this add-on isn't active (see ADMIN_NAV_ITEMS).
  if (agencyConfig && !hasIntelligencePro) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("Intelligence Pro")} />
        <EmptyState
          icon={Lock}
          title={t("Intelligence Pro isn't enabled for your agency")}
          description={t("Ask your platform administrator to add the Intelligence Pro add-on.")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Intelligence Pro")}
        description={t("What happened, how you're performing, what changed, and what needs attention.")}
      />
      <Tabs defaultValue="dashboard">
        <TabsList>
          <TabsTrigger value="dashboard">{t("Dashboard")}</TabsTrigger>
          <TabsTrigger value="reports">{t("Reports")}</TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="pt-4">
          <IntelligenceDashboard />
        </TabsContent>
        <TabsContent value="reports" className="pt-4">
          <ReportGenerator />
        </TabsContent>
      </Tabs>
    </div>
  );
}
