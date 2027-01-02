"use client";

import Link from "next/link";
import { Factory, Package, Truck, Users, Warehouse, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCylinderOverviewApi } from "@/hooks/api/cylinderStock/useCylinderStockApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { totalCylinders } from "@/module/orders/util/partialOrder";
import type { CylinderOverview as Overview, CylinderStates } from "@/types";
import { formatCylinderMap } from "@/utils/format";

const sum = ({ filled, empty, faulty }: CylinderStates) => filled + empty + faulty;

/** Where every cylinder is now: one card for each size, then who has them. */
export function CylinderOverview() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = useCylinderOverviewApi();

  if (isLoading) return <Skeleton className="h-96 w-full" />;
  if (!data) return <LoadError onRetry={refetch} />;
  if (data.types.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title={t("No cylinders yet")}
        description={t("Open Warehouses and record the cylinders you bought.")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {data.types.map((row) => (
          <SizeCard key={row.type} row={row} />
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Holders
          title={t("On trucks")}
          empty={t("No cylinders on trucks.")}
          rows={data.agents.map(({ _id, name, filled, empty, faulty }) => ({
            _id,
            name,
            href: `/admin/delivery-agents/${_id}`,
            count: totalCylinders(filled) + totalCylinders(empty) + totalCylinders(faulty),
            lines: [
              totalCylinders(filled) > 0 && t("Filled: {{quantity}}", { quantity: formatCylinderMap(filled) }),
              totalCylinders(empty) > 0 && t("Empties: {{quantity}}", { quantity: formatCylinderMap(empty) }),
              totalCylinders(faulty) > 0 && t("Faulty: {{quantity}}", { quantity: formatCylinderMap(faulty) }),
            ].filter((line) => line !== false),
          }))}
        />
        <Holders
          title={t("With customers")}
          note={
            data.customerCount > data.customers.length
              ? t("The {{shown}} customers with the most, out of {{total}}.", {
                  shown: data.customers.length,
                  total: data.customerCount,
                })
              : undefined
          }
          empty={t("No cylinders with customers.")}
          rows={data.customers.map(({ _id, name, quantities }) => ({
            _id,
            name,
            href: `/admin/customers/${_id}`,
            count: totalCylinders(quantities),
            lines: [formatCylinderMap(quantities)],
          }))}
        />
      </div>
    </div>
  );
}

function SizeCard({ row }: { row: Overview["types"][number] }) {
  const { t } = useTranslation();
  const states = ({ filled, empty, faulty }: CylinderStates) =>
    [
      filled > 0 && t("{{count}} filled", { count: filled }),
      empty > 0 && t("{{count}} empty", { count: empty }),
      faulty > 0 && t("{{count}} faulty", { count: faulty }),
    ]
      .filter(Boolean)
      .join(" · ");
  const places: { icon: LucideIcon; label: string; count: number; detail?: string; bar: string }[] = [
    { icon: Warehouse, label: t("In warehouses"), count: sum(row.warehouses), detail: states(row.warehouses), bar: "bg-good" },
    { icon: Truck, label: t("On trucks"), count: sum(row.trucks), detail: states(row.trucks), bar: "bg-primary" },
    { icon: Users, label: t("With customers"), count: row.customers, bar: "bg-link" },
    { icon: Factory, label: t("At the factory"), count: row.factory, detail: t("Sent, not back yet"), bar: "bg-muted-foreground" },
  ];
  const traded = [
    row.bought > 0 && t("Bought {{count}}", { count: row.bought }),
    row.givenBack > 0 && t("Given back {{count}}", { count: row.givenBack }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-baseline justify-between gap-3">
          <span>{row.type} kg</span>
          <span className="text-2xl tabular-nums">
            {row.total} <span className="text-sm font-normal text-muted-foreground">{t("in all")}</span>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {places
            .filter((place) => place.count > 0)
            .map((place) => (
              <span key={place.label} className={place.bar} style={{ flexGrow: place.count, flexBasis: 0 }} />
            ))}
        </div>
        <ul className="divide-y">
          {places.map(({ icon: Icon, label, count, detail, bar }) => (
            <li key={label} className={cn("flex items-center gap-3 py-2.5", count === 0 && "text-muted-foreground")}>
              <Icon aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-medium">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", count > 0 ? bar : "bg-muted")} />
                  {label}
                </p>
                {count > 0 && detail && <p className="text-sm text-muted-foreground">{detail}</p>}
              </div>
              <span className="text-lg font-semibold tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
        {traded && <p className="text-sm text-muted-foreground">{traded}</p>}
      </CardContent>
    </Card>
  );
}

function Holders({
  title,
  note,
  empty,
  rows,
}: {
  title: string;
  note?: string;
  empty: string;
  rows: { _id: string; name: string; href: string; count: number; lines: string[] }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li key={row._id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <Link href={row.href} className="tap font-medium hover:underline">
                    {row.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">{row.lines.join(" · ")}</p>
                </div>
                <span className="text-lg font-semibold tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
