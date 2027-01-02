"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { toast } from "sonner";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { HowToUse } from "@/components/HowToUse";
import { MapsLinkInput } from "@/components/MapsLinkInput";
import { TUTORIALS } from "@/constant/tutorials";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { GeoPoint } from "@/types";

const LocationPickerMapInner = dynamic(
  () => import("./LocationPickerMapInner").then((m) => m.LocationPickerMapInner),
  { ssr: false, loading: () => <Skeleton className="h-full w-full" /> },
);

// Delivery Pro §1/§6 — "enter the address or pick from map", with zero
// paid-API cost: OpenStreetMap tiles + a draggable/click-to-place pin
// (react-leaflet, already a dependency) instead of Google Places/Geocoding.
// The free-text address field stays a separate input elsewhere (User.address)
// — this component only ever produces coordinates.
export function LocationPickerMap({
  value,
  onChange,
  heightClassName = "h-56",
  canPaste = false,
}: {
  value: GeoPoint | null;
  onChange: (point: GeoPoint) => void;
  heightClassName?: string;
  /** Admin portal only: a field for a Google Maps link. */
  canPaste?: boolean;
}) {
  const { t } = useTranslation();
  const [isLocating, setIsLocating] = useState(false);
  // Near the place, but not exact: only moves the map, until the person picks the spot.
  const [area, setArea] = useState<GeoPoint | null>(null);

  function handlePick(point: GeoPoint) {
    setArea(null);
    onChange(point);
  }

  function handleUseCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error(t("Location isn't available on this device/browser."));
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        handlePick({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => {
        setIsLocating(false);
        toast.error(t("Couldn't get your location. Check location permission and try again."));
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
  }

  return (
    <div className="space-y-2">
      {canPaste && (
        <div>
          <div className="flex justify-end">
            <HowToUse tutorial={TUTORIALS.admin.location} />
          </div>
          <MapsLinkInput onFound={handlePick} onArea={setArea} />
        </div>
      )}
      {area && (
        <p role="status" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn">
          {t("This link shows only the area. Tap the exact place on the map.")}
        </p>
      )}
      <div className={`overflow-hidden rounded-md border ${heightClassName}`}>
        <LocationPickerMapInner value={value} area={area} onChange={handlePick} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {value
            ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`
            : t("Tap the map to set the location, or use your current position.")}
        </p>
        <Button type="button" variant="outline" size="sm" disabled={isLocating} onClick={handleUseCurrentLocation}>
          <LocateFixed className="mr-1 h-4 w-4" /> {t("Use my location")}
        </Button>
      </div>
    </div>
  );
}
