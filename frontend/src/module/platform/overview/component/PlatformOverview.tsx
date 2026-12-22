"use client";

import Link from "next/link";
import { Building2, CalendarClock, PhoneCall, UserCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/KpiCard";
import { PageHeader } from "@/components/PageHeader";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useDemoRequestsApi } from "@/hooks/api/platform/useDemoRequestsApi";
import { useMaintenanceDueApi } from "@/hooks/api/platform/useMaintenanceApi";
import { usePlatformAgenciesListApi } from "@/hooks/api/platform/usePlatformAgenciesApi";
import { CreateAgencyDialog } from "@/module/platform/agencies/component/CreateAgencyDialog";
import { AccountDeletionsCard } from "@/module/platform/accountDeletions/component/AccountDeletionsCard";
import { DemoRequestList } from "@/module/platform/demoRequests/component/DemoRequestList";
import { MaintenanceBadge } from "@/module/platform/maintenance/component/MaintenanceBadge";
import { MarkPaidButton } from "@/module/platform/maintenance/component/MarkPaidButton";
import { daysUntil } from "@/module/platform/maintenance/util/dueState";
import { QueueRow } from "@/module/today/component/QueueRow";
import { formatDate, formatMoney } from "@/utils/format";

export function PlatformOverview() {
  const { t } = useTranslation();
  // Only the totals are used from these, so ask for one row.
  const newRequests = useDemoRequestsApi({ status: "new", limit: 1 });
  const joined = useDemoRequestsApi({ status: "joined", limit: 1 });
  const activeAgencies = usePlatformAgenciesListApi({ status: "active", limit: 1 });

  const open = useDemoRequestsApi({ status: "open", limit: 5 });
  const maintenance = useMaintenanceDueApi();
  const overdue = maintenance.data?.some((item) => daysUntil(item.dueAt) < 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Overview")}
        description={t("New business and payments due.")}
        actions={<CreateAgencyDialog />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label={t("New demo requests")}
          value={newRequests.data?.total ?? "—"}
          hint={t("Waiting for a call")}
          icon={PhoneCall}
          tone={newRequests.data?.total ? "warning" : "default"}
        />
        <KpiCard label={t("Active agencies")} value={activeAgencies.data?.total ?? "—"} icon={Building2} />
        <KpiCard
          label={t("Maintenance due")}
          value={maintenance.data?.length ?? "—"}
          hint={t("Within 30 days or overdue")}
          icon={CalendarClock}
          tone={overdue ? "destructive" : "default"}
        />
        <KpiCard label={t("Joined from a demo")} value={joined.data?.total ?? "—"} icon={UserCheck} />
      </div>

      <AccountDeletionsCard />

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">{t("Demo requests")}</CardTitle>
              <Link href="/utility/demo-requests" className="tap text-sm text-link hover:underline">
                {t("See all")}
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {open.isError ? (
              <p className="text-sm text-destructive">{t("Could not load demo requests. Try again.")}</p>
            ) : !open.data ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <DemoRequestList
                requests={open.data.data}
                emptyText={t("New requests from the website and the app appear here.")}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Maintenance due")}</CardTitle>
            <CardDescription>{t("Yearly charge on one-time plans")}</CardDescription>
          </CardHeader>
          <CardContent>
            {maintenance.isError ? (
              <p className="text-sm text-destructive">{t("Could not load maintenance payments. Try again.")}</p>
            ) : !maintenance.data ? (
              <Skeleton className="h-24 w-full" />
            ) : maintenance.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("Nothing due in the next 30 days.")}</p>
            ) : (
              <ul className="space-y-2.5">
                {maintenance.data.map((item) => (
                  <QueueRow
                    key={item.id}
                    title={item.name}
                    href={`/utility/agencies/${item.id}`}
                    badge={<MaintenanceBadge dueAt={item.dueAt} />}
                    detail={`${formatMoney(item.amount)} · ${formatDate(item.dueAt)}`}
                    actions={
                      <MarkPaidButton
                        agencyId={item.id}
                        agencyName={item.name}
                        dueAt={item.dueAt}
                        amount={item.amount}
                      />
                    }
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
