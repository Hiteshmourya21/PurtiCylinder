"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { reportError } from "@/utils/errorReporting/reportError";

/** What an `error.tsx` shows. An error that lands here never reaches the window's own error event, so it is reported here. */
export function PageError({ error, home }: { error: Error; home: string }) {
  const { t } = useTranslation();
  useEffect(() => reportError(error), [error]);

  return (
    <div role="alert">
      <EmptyState
        icon={TriangleAlert}
        title={t("This page stopped working")}
        description={t("Nothing you saved is lost. Open the page again.")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {/* A full reload: after an update of the website, only that brings the new files. */}
            <Button onClick={() => window.location.reload()}>{t("Open again")}</Button>
            <Button asChild variant="outline">
              <Link href={home}>{t("Go to the start page")}</Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
