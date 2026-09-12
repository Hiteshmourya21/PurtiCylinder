import { useEffect, useRef } from "react";
import { useUpdateOwnLocationApi } from "@/hooks/api/delivery/useDeliveryLocationApi";

const UPDATE_INTERVAL_MS = 60_000;

// Shares the delivery agent's current position with the backend at most once
// a minute — matches the "current/last-known location only, no GPS history"
// requirement (the backend just overwrites User.currentLocation, no separate
// tracking collection). Only meant to run while an order is actively out for
// delivery, so callers gate `enabled` on that.
export function useShareLocation(enabled: boolean) {
  const updateLocation = useUpdateOwnLocationApi();
  const lastSentAt = useRef(0);

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - lastSentAt.current < UPDATE_INTERVAL_MS) return;
        lastSentAt.current = now;
        updateLocation.mutate({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => undefined,
      { enableHighAccuracy: false, maximumAge: 30_000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
