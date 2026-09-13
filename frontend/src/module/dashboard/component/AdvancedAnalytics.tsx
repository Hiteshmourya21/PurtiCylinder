"use client";

import { ClipboardList, IndianRupee, Users, Flame } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAnalyticsComparisonApi } from "@/hooks/api/dashboard/useDashboardApi";
import { formatMoney } from "@/utils/format";
import { GrowthCard } from "./GrowthCard";

export function AdvancedAnalytics({ range }: { range: { from?: string; to?: string } | null }) {
  const { t } = useTranslation();
  const { data, isLoading } = useAnalyticsComparisonApi(range ?? undefined);

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">{t("Advanced Analytics")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("Growth compared to the same length period immediately before this one.")}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GrowthCard
          label={t("Orders")}
          value={data.current.orders}
          changePct={data.changePct.orders}
          icon={ClipboardList}
        />
        <GrowthCard
          label={t("Revenue")}
          value={formatMoney(data.current.revenue)}
          changePct={data.changePct.revenue}
          icon={IndianRupee}
        />
        <GrowthCard
          label={t("New Customers")}
          value={data.current.newCustomers}
          changePct={data.changePct.newCustomers}
          icon={Users}
        />
        <GrowthCard
          label={t("Cylinders Ordered")}
          value={data.current.cylindersOrdered}
          changePct={data.changePct.cylindersOrdered}
          icon={Flame}
        />
      </div>
    </div>
  );
}
