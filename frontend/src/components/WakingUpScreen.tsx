"use client";

import { useSyncExternalStore } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { wakingStore } from "@/utils/api/serverWake";

/** Covers the page while the server starts. What was typed stays underneath, and is sent after. */
export function WakingUpScreen() {
  const { t } = useTranslation();
  const isShown = useSyncExternalStore(wakingStore.subscribe, wakingStore.isShown, () => false);

  if (!isShown) return null;
  return (
    <div
      role="status"
      className="pointer-events-auto fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background p-6 text-center"
    >
      <LoaderCircle aria-hidden className="h-10 w-10 animate-spin text-primary motion-reduce:animate-none" />
      <p className="text-xl font-bold">{t("Getting things ready")}</p>
      <p className="max-w-xs text-muted-foreground">
        {t("This can take up to a minute after a quiet time. Keep this page open.")}
      </p>
    </div>
  );
}
