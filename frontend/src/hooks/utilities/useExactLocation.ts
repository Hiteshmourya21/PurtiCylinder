import { useState } from "react";
import { useTranslation } from "./useTranslation";
import type { GeoPoint } from "@/types";

/** Beyond this, the point can be on another street. Phones indoors often give a rough guess first. */
const MAX_ERROR_METRES = 100;

/** Where the phone is now, exact enough to deliver to. */
export function useExactLocation() {
  const { t } = useTranslation();
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function locate(onFound: (point: GeoPoint) => void) {
    const fail = (message: string) => {
      setIsLocating(false);
      setError(message);
    };
    if (!navigator.geolocation) return fail(t("Location isn't available on this device/browser."));
    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (coords.accuracy > MAX_ERROR_METRES) {
          return fail(
            t("The phone is not sure where you are (within {{m}} m). Step outside and try again.", {
              m: Math.round(coords.accuracy),
            }),
          );
        }
        setIsLocating(false);
        onFound({ lat: coords.latitude, lng: coords.longitude });
      },
      () => fail(t("Couldn't get your location. Check location permission and try again.")),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  }

  return { locate, isLocating, error };
}
