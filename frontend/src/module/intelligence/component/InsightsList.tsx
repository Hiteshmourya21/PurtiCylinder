"use client";

import Link from "next/link";
import { AlertTriangle, Info, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { insightDrillDownUrl } from "@/utils/insightLinks";
import type { GeneratedInsight } from "@/types";

const SEVERITY_ICON = { info: Info, warning: AlertTriangle, critical: TriangleAlert } as const;
const SEVERITY_VARIANT = { info: "default", warning: "destructive", critical: "destructive" } as const;

// Renders the deterministic insight engine's output — every report type
// (business/customer/agent) funnels its GeneratedInsight[] through this one
// component, matching the report generator's "shared renderer" design.
export function InsightsList({ insights }: { insights: GeneratedInsight[] }) {
  const { t } = useTranslation();

  if (insights.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("No notable changes this period.")}</p>;
  }

  return (
    <div className="space-y-2">
      {insights.map((insight, i) => {
        const Icon = SEVERITY_ICON[insight.severity];
        const drillDownUrl = insightDrillDownUrl(insight.relatedEntityType, insight.relatedEntityId);
        return (
          <Alert key={i} variant={SEVERITY_VARIANT[insight.severity]}>
            <Icon className="h-4 w-4" />
            <AlertTitle className="text-sm">{t(insight.message)}</AlertTitle>
            {(insight.recommendedAction || drillDownUrl) && (
              <AlertDescription className="flex flex-wrap items-center gap-2 text-xs">
                {insight.recommendedAction && <span>{t(insight.recommendedAction)}</span>}
                {drillDownUrl && (
                  <Link href={drillDownUrl} className="text-primary hover:underline">
                    {t("View details")}
                  </Link>
                )}
              </AlertDescription>
            )}
          </Alert>
        );
      })}
    </div>
  );
}
