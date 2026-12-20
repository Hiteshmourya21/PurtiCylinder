"use client";

import { Lock, Package, Truck, Clock, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { KpiCard } from "@/components/KpiCard";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useDeliveryOpsSummaryApi } from "@/hooks/api/delivery/useDeliveryOpsApi";
import { DeliveryExceptionCenter } from "./DeliveryExceptionCenter";
import { AreaPerformance } from "./AreaPerformance";

// Delivery Pro's ops dashboard — the "first build" from premiumModules.md
// that got deferred for the user's own reduced-scope MVP; built now.
// Pending/assigned/active/delayed counts plus per-agent workload, backed by
// DeliverySlaService (which also runs the 10-minute delay-detection cron
// that flags the "delayed" figure below).
export function DeliveryOpsDashboard() {
  const { t } = useTranslation();
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const hasDeliveryPro = agencyConfig?.features.deliveryPro ?? false;
  const { data: summary, isLoading } = useDeliveryOpsSummaryApi();

  if (agencyConfig && !hasDeliveryPro) {
    return (
      <EmptyState
        icon={Lock}
        title={t("Delivery Pro isn't enabled for your agency")}
        description={t("Ask your platform administrator to add the Delivery Pro add-on.")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Delivery Operations")}
        description={t("Live pending/assigned/active/delayed counts and agent workload.")}
      />

      {isLoading || !summary ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label={t("Pending")} value={summary.pendingCount} icon={Package} />
            <KpiCard label={t("Assigned")} value={summary.assignedCount} icon={Truck} />
            <KpiCard label={t("Active")} value={summary.activeCount} icon={Clock} />
            <KpiCard
              label={t("Delayed")}
              value={summary.delayedCount}
              icon={AlertTriangle}
              tone={summary.delayedCount > 0 ? "warning" : "default"}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("Agent Workload")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {summary.agentWorkload.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No agents currently have active orders.")}</p>
              ) : (
                summary.agentWorkload.map((agent) => (
                  <div key={agent.agentId} className="flex items-center justify-between rounded-md border p-2.5 text-sm">
                    <span className="font-medium">{agent.name}</span>
                    <span className="text-muted-foreground">
                      {t("{{count}} active orders", { count: agent.activeOrderCount })}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <DeliveryExceptionCenter />

          <AreaPerformance />
        </>
      )}
    </div>
  );
}
