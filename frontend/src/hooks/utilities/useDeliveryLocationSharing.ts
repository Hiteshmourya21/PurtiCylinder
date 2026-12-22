import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "./useTranslation";
import { useShareLocation } from "./useShareLocation";

const STORAGE_KEY = "pc_delivery_sharing_location";

// The explicit "enable live location" control the delivery portal was
// missing — a passive per-order geolocation watch never actually asked the
// browser for permission in response to a user gesture, so it silently did
// nothing. This is a single on/off switch (persisted so it survives page
// navigation/reload) that any delivery page can read/drive from the shell.
//
// `mandatory` (Delivery Pro): the agent's own smart-assignment and
// nearest-drop features are useless without a current location, so sharing
// auto-enables on login and can't be switched off from the UI — the app
// still can't override a denied OS/browser permission, but it never gives
// the agent an "off" option to begin with. Plain Live Tracking (not
// Delivery Pro) keeps the original opt-in behavior.
export function useDeliveryLocationSharing(allowed: boolean = true, mandatory: boolean = false) {
  const { t } = useTranslation();
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Ignore a stale "was on" from localStorage if the agency's Live
    // Tracking add-on has since been removed — the backend rejects the
    // location PATCH now anyway (see DeliveryController.updateLocation),
    // this just avoids silently retrying into a 409 every minute. Mandatory
    // mode ignores the stored flag entirely and always starts on.
    const storedOn = window.localStorage.getItem(STORAGE_KEY) === "true";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnabledState(allowed && (mandatory || storedOn));
  }, [allowed, mandatory]);

  function setEnabled(next: boolean) {
    if (!next && mandatory) {
      toast.error(t("Location sharing is required while Delivery Pro is enabled for your agency."));
      return;
    }
    if (next && !allowed) {
      toast.error(t("Live tracking isn't enabled for your agency. Ask your admin to add the Live Tracking add-on."));
      return;
    }
    if (next && typeof window !== "undefined" && !window.isSecureContext) {
      // The Geolocation API is unavailable (not just permission-denied, but
      // entirely absent) on any non-HTTPS origin except localhost — a very
      // easy trap when testing the delivery portal on a phone over a plain
      // http://<lan-ip>:3000 address. Surface this distinctly since it looks
      // identical to "not working" otherwise, with no permission prompt ever
      // appearing.
      toast.error(
        t("Location sharing needs a secure connection (HTTPS). A plain http:// address (e.g. a LAN IP) won't work — use localhost or an HTTPS URL."),
      );
      return;
    }
    setEnabledState(next);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, String(next));
  }

  useShareLocation(allowed && enabled, (error) => {
    if (error.code === error.PERMISSION_DENIED) {
      toast.error(t("Location permission denied — allow location access in your browser settings."));
    } else {
      toast.error(t("Could not get your location."));
    }
    // Mandatory mode never turns itself off on a failed attempt — intent
    // stays "on" (that's the whole point), only the toast tells the agent
    // why it isn't actually working yet. Non-mandatory keeps the original
    // behavior: a failure flips the switch back off.
    if (!mandatory) setEnabled(false);
  });

  return { enabled, setEnabled };
}
