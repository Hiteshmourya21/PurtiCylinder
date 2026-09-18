"use client";

import { Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { GeoPoint } from "@/types";

// Delivery Pro §4 — Google Maps owns the actual road route/traffic/ETA, we
// only hand it the destination. The `maps.google.com` URL scheme (not the
// Directions API) is free and needs no API key: it opens the Google Maps
// app on a phone (falls back to the web UI if the app isn't installed)
// already routed from the device's current location, exactly like tapping
// a pin and hitting "Directions" would.
export function NavigateButton({
  destination,
  size = "sm",
  variant = "outline",
  iconOnly = false,
  className,
  onNavigate,
}: {
  destination: GeoPoint | null | undefined;
  size?: "sm" | "default" | "icon" | "icon-sm";
  variant?: "outline" | "default" | "ghost";
  iconOnly?: boolean;
  className?: string;
  // Fires right before the external Maps link opens — deliberately generic
  // (this component has no attendance/Managing-Pro knowledge of its own);
  // delivery-portal call sites pass a handler that logs a navigation
  // activity event, see DeliveryOrderDetail.tsx.
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  if (!destination) return null;

  const href = `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`;

  return (
    <Button
      asChild
      size={iconOnly ? "icon-sm" : size}
      variant={variant}
      className={className}
      title={t("Navigate")}
      onClick={onNavigate}
    >
      <a href={href} target="_blank" rel="noopener noreferrer">
        <Navigation className={iconOnly ? "h-4 w-4" : "mr-1 h-4 w-4"} />
        {iconOnly ? <span className="sr-only">{t("Navigate")}</span> : t("Navigate")}
      </a>
    </Button>
  );
}
