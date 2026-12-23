"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { SystemStats } from "@/types";
import { formatBytes, formatCount } from "../util/numbers";
import { BarList } from "./BarList";

// From here on it is time to plan a bigger database.
const WARN_AT = 70;
const URGENT_AT = 90;
const LARGEST = 6;

export function DatabaseCard({ database }: { database: SystemStats["database"] }) {
  const { t } = useTranslation();
  if (!database) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Database size")}</CardTitle>
          <CardDescription>
            {t("The size could not be read. The database user may not have the right to see it.")}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { usedBytes, limitBytes, dataBytes, indexBytes, diskBytes, records, collections } = database;
  const percent = limitBytes ? (usedBytes / limitBytes) * 100 : null;
  const facts = [
    { label: t("Data"), value: formatBytes(dataBytes) },
    { label: t("Indexes"), value: formatBytes(indexBytes) },
    { label: t("On disk, compressed"), value: formatBytes(diskBytes) },
    { label: t("Records"), value: formatCount(records) },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Database size")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-2 lg:gap-10">
        <div>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <b className="font-heading text-3xl tabular-nums">{formatBytes(usedBytes)}</b>
            {limitBytes && (
              <span className="text-muted-foreground">
                {t("of {{limit}} ({{percent}}%)", { limit: formatBytes(limitBytes), percent: percent!.toFixed(1) })}
              </span>
            )}
          </p>
          {percent !== null && (
            <>
              <div
                role="meter"
                aria-label={t("Database size")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round(percent))}
                className="mt-3 h-3 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn(
                    "h-full rounded-full bg-good",
                    percent >= WARN_AT && "bg-warn",
                    percent >= URGENT_AT && "bg-destructive",
                  )}
                  style={{ width: `${Math.min(100, Math.max(1, percent))}%` }}
                />
              </div>
              {percent >= WARN_AT && (
                <p role="status" className="mt-2 text-sm font-medium">
                  {t("Move to a bigger database plan soon. When it is full, nothing new can be saved.")}
                </p>
              )}
            </>
          )}
          <dl className="mt-5 grid grid-cols-2 gap-4">
            {facts.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-medium">{t("What takes the most space")}</h3>
          <BarList
            rows={collections.slice(0, LARGEST).map(({ name, records: count, bytes }) => ({
              key: name,
              // The names from the database itself, which support and logs use too.
              label: name,
              amount: bytes,
              value: formatBytes(bytes),
              detail: t("{{count}} records", { count: formatCount(count) }),
            }))}
          />
        </div>
      </CardContent>
    </Card>
  );
}
