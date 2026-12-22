"use client";

import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** Stays under the header while there is no internet. Saves wait by themselves (TanStack Query), taps on links too (next.config.ts). */
export function OfflineBanner() {
  const { t } = useTranslation();
  const isOffline = useOffline();

  // The outer element is always there, or a screen reader would miss the change.
  return (
    <div role="status" className="sticky top-14 z-20 md:top-16">
      {isOffline && (
        <p className="flex items-center gap-3 bg-warn-bg px-4 py-2.5 text-sm font-medium text-warn md:px-6">
          <WifiOff aria-hidden className="h-4 w-4 shrink-0" />
          {t("No internet. Keep the app open: what you save is sent when it is back.")}
        </p>
      )}
    </div>
  );
}
