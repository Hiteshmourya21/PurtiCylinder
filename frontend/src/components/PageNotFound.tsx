"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { useTranslation } from "@/hooks/utilities/useTranslation";

const noChanges = () => () => undefined;
const PORTALS = ["admin", "user", "delivery", "utility"];

export function PageNotFound() {
  const { t } = useTranslation();
  // This page is built once for every wrong address, so only the browser knows which one it is.
  const path = useSyncExternalStore(noChanges, () => window.location.pathname, () => "/");
  const portal = path.split("/")[1];
  // A portal's own address leads to its start page, or to its login.
  const home = PORTALS.includes(portal) ? `/${portal}` : "/";

  return (
    <main className="mx-auto w-full max-w-lg p-4 pt-24">
      <EmptyState
        icon={SearchX}
        title={t("This page does not exist")}
        description={t("The address may be old or mistyped.")}
        action={
          <Button asChild>
            <Link href={home}>{t("Go to the start page")}</Link>
          </Button>
        }
      />
    </main>
  );
}
