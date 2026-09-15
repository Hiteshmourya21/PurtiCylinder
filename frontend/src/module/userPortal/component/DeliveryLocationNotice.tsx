"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useUserUpdateSelfApi } from "@/hooks/api/users/useUserSelfApi";
import type { GeoPoint } from "@/types";

// Delivery is only as accurate as this saved point (OrdersService.
// getTracking()'s `destination` reads User.location directly) — a customer
// ordering from somewhere other than their registered address (a
// restaurant, a friend's place) needs an explicit, low-friction way to
// update it right where they place the order, not buried in account
// settings. One-shot capture (getCurrentPosition), not continuous — this
// is a set-once destination, unlike a delivery agent's live currentLocation.
export function DeliveryLocationNotice({ location }: { location?: GeoPoint | null }) {
  const { t } = useTranslation();
  const updateSelf = useUserUpdateSelfApi();
  const [isCapturing, setIsCapturing] = useState(false);

  function handleUpdateLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error(t("Location isn't available on this device/browser."));
      return;
    }
    setIsCapturing(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsCapturing(false);
        updateSelf.mutate(
          { location: { lat: position.coords.latitude, lng: position.coords.longitude } },
          { onSuccess: () => toast.success(t("Delivery location updated.")) },
        );
      },
      () => {
        setIsCapturing(false);
        toast.error(t("Couldn't get your location. Check location permission and try again."));
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-muted-foreground">
          {location
            ? t(
                "Ordering from somewhere other than your saved address (a restaurant, a friend's place)? Update your location for accurate delivery.",
              )
            : t("No delivery location saved yet. Add one so your agent can find you accurately.")}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0"
        disabled={isCapturing || updateSelf.isPending}
        onClick={handleUpdateLocation}
      >
        {t("Update my location")}
      </Button>
    </div>
  );
}
