"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/PageHeader";
import { SectionPending } from "@/components/SectionPending";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import type { AgencyConfiguration } from "@/types";
import { BrandingSettings } from "./BrandingSettings";
import { CylinderSettings } from "./CylinderSettings";
import { DailySummarySettings } from "./DailySummarySettings";
import { GstSettings } from "./GstSettings";
import { OrderQrCard } from "./OrderQrCard";
import { OrderSettings } from "./OrderSettings";
import { PaymentSettings } from "./PaymentSettings";
import { ShiftsSettings } from "./ShiftsSettings";

interface SettingsTab {
  value: string;
  label: string;
  content: ReactNode;
}

function tabsFor(config: AgencyConfiguration): SettingsTab[] {
  return [
    {
      value: "agency",
      label: "Agency",
      content: (
        <>
          <CylinderSettings config={config} />
          <DailySummarySettings config={config} />
        </>
      ),
    },
    {
      value: "orders",
      label: "Orders",
      content: (
        <>
          <OrderSettings config={config} />
          <OrderQrCard agencyName={config.agency.name} />
        </>
      ),
    },
    {
      value: "payments",
      label: "Payments",
      content: (
        <>
          <PaymentSettings config={config} />
          <GstSettings config={config} />
        </>
      ),
    },
    ...(config.features.whiteLabel ? [{ value: "branding", label: "Branding", content: <BrandingSettings /> }] : []),
    ...(config.features.managingPro ? [{ value: "shifts", label: "Shifts", content: <ShiftsSettings /> }] : []),
  ];
}

export function SettingsPage() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const requested = useSearchParams().get("tab");
  const { data: config, isLoading, refetch } = useAgencyConfigurationApi();
  const tabs = config ? tabsFor(config) : [];
  const current = tabs.find((tab) => tab.value === requested) ?? tabs[0];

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
      {!current ? (
        <SectionPending query={{ isLoading, refetch }} />
      ) : (
        // In the URL, so a reload or a link opens the same tab. Replaced, so
        // the phone's back button leaves Settings instead of walking the tabs.
        <Tabs
          value={current.value}
          onValueChange={(tab) => window.history.replaceState(null, "", `${pathname}?tab=${tab}`)}
        >
          <TabsList>
            {tabs.map(({ value, label }) => (
              <TabsTrigger key={value} value={value}>
                {t(label)}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map(({ value, content }) => (
            // All stay on the page, so changing the tab loses nothing typed.
            <TabsContent
              key={value}
              value={value}
              forceMount
              className="space-y-4 pt-2 data-[state=inactive]:hidden"
            >
              {content}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
