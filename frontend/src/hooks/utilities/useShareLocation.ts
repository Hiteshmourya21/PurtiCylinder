import { useEffect, useRef } from "react";
import { useUpdateOwnLocationApi } from "@/hooks/api/delivery/useDeliveryLocationApi";

const UPDATE_INTERVAL_MS = 60_000;

// Shares the delivery agent's current position with the backend at most once
// a minute — matches the "current/last-known location only, no GPS history"
// requirement (the backend just overwrites User.currentLocation, no separate
// tracking collection). `onError` surfaces permission-denied/unavailable
// failures instead of silently doing nothing, which is what made "location
// sharing" look broken with no way to tell why.
export function useShareLocation(enabled: boolean, onError?: (error: GeolocationPositionError) => void) {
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
      (error) => onError?.(error),
      { enableHighAccuracy: false, maximumAge: 30_000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
}
