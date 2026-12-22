"use client";

import { SearchX, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { RequestError } from "@/utils/api/request";

/**
 * Shown when something could not be loaded, so that it never looks like an
 * empty list. Use it whenever there is no data and nothing is loading: without
 * internet a request waits, and is neither loading nor failed.
 */
export function LoadError({
  onRetry,
  error,
  notFound,
}: {
  onRetry: () => unknown;
  /** Both for a page about one thing, which may really not exist. */
  error?: RequestError | null;
  notFound?: string;
}) {
  const { t } = useTranslation();
  if (notFound && error?.statusCode && error.statusCode < 500) return <EmptyState icon={SearchX} title={notFound} />;

  return (
    <div role="alert">
      <EmptyState
        icon={WifiOff}
        title={t("This could not load")}
        description={t("Check your internet connection and try again.")}
        action={<Button onClick={() => onRetry()}>{t("Try again")}</Button>}
      />
    </div>
  );
}
