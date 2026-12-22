"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isInNativeShell, notifyNative, onNativeMessage } from "@/utils/nativeBridge";

const HOMES = ["/", "/admin/dashboard", "/user/dashboard", "/delivery/orders", "/utility/dashboard"];

const OPEN_LAYER = ["dialog", "alertdialog", "menu", "listbox"]
  .map((role) => `[role=${role}][data-state=open]`)
  .join(", ");

function canGoBack(): boolean {
  // Newer WebViews know it. The length also counts the pages after this one.
  const { navigation } = window as { navigation?: { canGoBack?: boolean } };
  return navigation?.canGoBack ?? window.history.length > 1;
}

/**
 * The phone's back button in the Android app: closes what is open, then goes
 * back, and on a start page leaves it to the app, which asks to press again.
 */
export function AppBackButton() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isInNativeShell()) return;
    return onNativeMessage((message) => {
      if (message.type !== "BACK_PRESSED") return;

      const isLayerOpen = !!document.querySelector(OPEN_LAYER);
      const isHome = !isLayerOpen && HOMES.includes(pathname);
      notifyNative({ type: "BACK_RESULT", exit: isHome });
      if (isHome) return;

      if (isLayerOpen) {
        // The top one closes, or stays when it is busy, as with a keyboard.
        (document.activeElement ?? document.body).dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        );
        return;
      }
      const [, portal, page] = pathname.split("/");
      // Behind a login page is the portal the person signed out of.
      if (page === "login") router.replace("/");
      else if (canGoBack()) window.history.back();
      // Opened by a notification: there is nothing behind it.
      else router.replace(HOMES.find((home) => home.startsWith(`/${portal}/`)) ?? "/");
    });
  }, [pathname, router]);

  return null;
}
