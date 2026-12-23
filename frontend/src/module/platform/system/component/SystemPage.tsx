"use client";

import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/KpiCard";
import { OrdersByMonthChart } from "@/components/LazyCharts";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { usePhotoStorageApi } from "@/hooks/api/platform/usePhotoStorageApi";
import { useSystemStatsApi } from "@/hooks/api/platform/useSystemStatsApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { ORDER_STATUS_STYLES } from "@/module/orders/util/statusStyles";
import type { OrderStatus, SystemStats } from "@/types";
import { formatDateTime, formatMoney } from "@/utils/format";
import { formatCount } from "../util/numbers";
import { BarList, type BarRow } from "./BarList";
import { DatabaseCard } from "./DatabaseCard";
import { PhotoStorageCard } from "./PhotoStorageCard";

type Translate = ReturnType<typeof useTranslation>["t"];

const countRow = (key: string, label: string, count: number): BarRow => ({
  key,
  label,
  amount: count,
  value: formatCount(count),
});

function figures(t: Translate, { agencies, orders, usersByRole, money, cylinders, godowns }: SystemStats) {
  return [
    {
      label: t("Agencies"),
      value: formatCount(agencies.total),
      hint: t("{{active}} active, {{fresh}} new this month", { active: agencies.active, fresh: agencies.newThisMonth }),
    },
    {
      label: t("Orders"),
      value: formatCount(orders.total),
      hint: t("{{today}} today, {{month}} this month", {
        today: formatCount(orders.today),
        month: formatCount(orders.thisMonth),
      }),
    },
    { label: t("Customers"), value: formatCount(usersByRole.consumer ?? 0) },
    { label: t("Delivery Agents"), value: formatCount(usersByRole.delivery_agent ?? 0) },
    { label: t("Order value"), value: formatMoney(money.orderValue), hint: t("Without cancelled orders") },
    { label: t("Collected on orders"), value: formatMoney(money.collected) },
    { label: t("Udhar Outstanding"), value: formatMoney(money.udhar) },
    {
      label: t("Cylinders delivered"),
      value: formatCount(cylinders.delivered),
      hint: t("{{full}} full and {{empty}} empty in {{godowns}} godowns", {
        full: formatCount(cylinders.full),
        empty: formatCount(cylinders.empty),
        godowns: formatCount(godowns),
      }),
    },
  ];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** The whole system in numbers, for the platform team. */
export function SystemPage() {
  const { t } = useTranslation();
  const { data, isLoading, isFetching, refetch } = useSystemStatsApi();
  const photoStorage = usePhotoStorageApi();

  function countAgain() {
    void refetch();
    void photoStorage.refetch();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("System")}
        description={
          data ? t("All agencies together. Counted {{time}}.", { time: formatDateTime(data.checkedAt) }) : t("All agencies together.")
        }
        actions={
          <Button variant="outline" disabled={isFetching || photoStorage.isFetching} onClick={countAgain}>
            <RefreshCw className={cn(isFetching && "motion-safe:animate-spin")} /> {t("Count again")}
          </Button>
        }
      />
      {data ? (
        <Stats stats={data} />
      ) : isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <LoadError onRetry={refetch} />
      )}
    </div>
  );
}

function Stats({ stats }: { stats: SystemStats }) {
  const { t } = useTranslation();
  const { agencies, orders, usersByRole } = stats;
  const statuses = Object.keys(ORDER_STATUS_STYLES) as OrderStatus[];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {figures(t, stats).map((figure) => (
          <KpiCard key={figure.label} {...figure} />
        ))}
      </div>

      <DatabaseCard database={stats.database} />
      <PhotoStorageCard />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title={t("Orders per month")}>
          <OrdersByMonthChart data={orders.byMonth} />
        </Section>
        <Section title={t("Orders by Status")}>
          <BarList
            rows={statuses.map((status) =>
              countRow(status, t(ORDER_STATUS_STYLES[status].label), orders.byStatus[status] ?? 0),
            )}
          />
        </Section>
        <Section title={t("Busiest agencies this month")}>
          {agencies.busiest.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("No agencies yet.")}</p>
          ) : (
            <BarList
              rows={agencies.busiest.map(({ id, name, orders: all, ordersThisMonth, customers }) => ({
                ...countRow(id, name, ordersThisMonth),
                href: `/utility/agencies/${id}`,
                detail: t("{{orders}} orders in total, {{customers}} customers", {
                  orders: formatCount(all),
                  customers: formatCount(customers),
                }),
              }))}
            />
          )}
        </Section>
        <div className="space-y-4">
          <Section title={t("Agencies by plan")}>
            <BarList rows={agencies.byPlan.map(({ name, count }) => countRow(name, name || t("No plan"), count))} />
          </Section>
          <Section title={t("People who can log in")}>
            <BarList
              rows={[
                countRow("consumer", t("Customers"), usersByRole.consumer ?? 0),
                countRow("delivery_agent", t("Delivery Agents"), usersByRole.delivery_agent ?? 0),
                countRow("admin", t("Owners"), usersByRole.admin ?? 0),
                countRow("manager", t("Managers"), usersByRole.manager ?? 0),
                countRow("platform_admin", t("Platform team"), usersByRole.platform_admin ?? 0),
              ]}
            />
          </Section>
        </div>
      </div>
    </>
  );
}
