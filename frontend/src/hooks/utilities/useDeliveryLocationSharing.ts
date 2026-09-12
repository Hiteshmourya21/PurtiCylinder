import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useShareLocation } from "./useShareLocation";

const STORAGE_KEY = "pc_delivery_sharing_location";

// The explicit "enable live location" control the delivery portal was
// missing — a passive per-order geolocation watch never actually asked the
// browser for permission in response to a user gesture, so it silently did
// nothing. This is a single on/off switch (persisted so it survives page
// navigation/reload) that any delivery page can read/drive from the shell.
export function useDeliveryLocationSharing() {
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setEnabledState(window.localStorage.getItem(STORAGE_KEY) === "true");
  }, []);

  function setEnabled(next: boolean) {
    setEnabledState(next);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, String(next));
  }

  useShareLocation(enabled, (error) => {
    if (error.code === error.PERMISSION_DENIED) {
      toast.error("Location permission denied — allow location access in your browser settings.");
    } else {
      toast.error("Could not get your location.");
    }
    setEnabled(false);
  });

  return { enabled, setEnabled };
}
