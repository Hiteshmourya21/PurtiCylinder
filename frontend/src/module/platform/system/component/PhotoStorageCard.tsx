"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LoadError } from "@/components/LoadError";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useCleanUpPhotosApi, usePhotoStorageApi } from "@/hooks/api/platform/usePhotoStorageApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { PhotoStorage } from "@/types";
import { formatBytes, formatCount } from "../util/numbers";
import { UsageMeter, WARN_AT } from "./UsageMeter";

const GB = 1024 ** 3;

/** Delivery photos at Cloudinary: how much is left, and room for more. */
export function PhotoStorageCard() {
  const { t } = useTranslation();
  const { data, isLoading, refetch } = usePhotoStorageApi();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Photo storage")}</CardTitle>
        {data && !data.isConfigured && (
          <CardDescription>
            {t("Delivery photos are off. Add the three Cloudinary settings on the server to turn them on.")}
          </CardDescription>
        )}
      </CardHeader>
      {data ? (
        (data.isConfigured || data.photos.count > 0) && (
          <CardContent className="grid gap-6 lg:grid-cols-2 lg:gap-10">
            <Usage storage={data} />
            <CleanUp older={data.older} />
          </CardContent>
        )
      ) : (
        <CardContent>{isLoading ? <Skeleton className="h-32 w-full" /> : <LoadError onRetry={refetch} />}</CardContent>
      )}
    </Card>
  );
}

function Usage({ storage: { usage, photos, waiting } }: { storage: PhotoStorage }) {
  const { t } = useTranslation();
  const percent = usage ? (usage.creditsUsed / usage.creditsLimit) * 100 : 0;
  const facts = [
    { label: t("Photos"), value: formatCount(photos.count) },
    { label: t("Size of the photos"), value: formatBytes(photos.bytes) },
    ...(usage ? [{ label: t("Everything at Cloudinary"), value: formatBytes(usage.storageBytes) }] : []),
    ...(waiting ? [{ label: t("Being deleted"), value: formatCount(waiting) }] : []),
  ];
  return (
    <div>
      {usage ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <b className="font-heading text-3xl tabular-nums">
              {/* One credit is 1 GB. */}
              {formatBytes(Math.max(0, usage.creditsLimit - usage.creditsUsed) * GB)}
            </b>
            <span className="text-muted-foreground">
              {t("left of {{limit}} ({{percent}}% used)", {
                limit: formatBytes(usage.creditsLimit * GB),
                percent: percent.toFixed(1),
              })}
            </span>
          </p>
          <UsageMeter label={t("Photo storage")} percent={percent} />
          {percent >= WARN_AT && (
            <p role="status" className="mt-2 text-sm font-medium">
              {t("Delete old photos soon. When it is full, Cloudinary can stop new photos.")}
            </p>
          )}
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Storing photos and looking at them (last 30 days) both count.")}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("Cloudinary did not say how much is left. Check the settings on the server, then count again.")}
        </p>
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
  );
}

function CleanUp({ older }: { older: PhotoStorage["older"] }) {
  const { t } = useTranslation();
  const cleanUp = useCleanUpPhotosApi();
  const [months, setMonths] = useState(6);
  const { count, bytes } = older.find((entry) => entry.months === months) ?? { count: 0, bytes: 0 };
  const found = t("{{count}} photos, {{size}}", { count: formatCount(count), size: formatBytes(bytes) });

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium">{t("Delete old photos")}</h3>
      <div className="space-y-1.5">
        <Label htmlFor="photo-age">{t("Older than")}</Label>
        <Select value={String(months)} onValueChange={(value) => setMonths(Number(value))}>
          <SelectTrigger id="photo-age" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {older.map((entry) => (
              <SelectItem key={entry.months} value={String(entry.months)}>
                {entry.months === 1 ? t("1 month") : t("{{count}} months", { count: entry.months })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-sm text-muted-foreground">{found}</p>
      <ConfirmDialog
        trigger={
          <Button variant="outline" disabled={count === 0}>
            <Trash2 /> {t("Delete these photos")}
          </Button>
        }
        title={t("Delete these photos?")}
        description={t("{{found}}, from all agencies. They cannot be brought back. The orders stay as they are.", { found })}
        confirmLabel={t("Delete photos")}
        isPending={cleanUp.isPending}
        onConfirm={(close) =>
          cleanUp.mutate(
            { months },
            {
              onSuccess: ({ removed }) => {
                close();
                toast.success(t("{{count}} photos are being deleted. The free space shows up a little later.", { count: formatCount(removed) }));
              },
            },
          )
        }
      />
    </div>
  );
}
