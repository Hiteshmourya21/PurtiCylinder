"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { adminTokenStorage, deliveryTokenStorage, userTokenStorage } from "@/utils/api/tokenStorage";
import { isInNativeShell } from "@/utils/nativeBridge";
import type { PublicOffers } from "../util/offers";
import { AppIntro } from "./AppIntro";
import { DemoRequestDialog } from "./DemoRequestDialog";
import { WebLanding } from "./WebLanding";

const noUpdates = () => () => {};

// Each portal keeps its own tokens, so a signed-in delivery agent or customer
// must be sent to their own home, not to the admin login.
function homeOfSignedInUser(): string {
  if (adminTokenStorage.getAccessToken()) return "/admin/dashboard";
  if (deliveryTokenStorage.getAccessToken()) return "/delivery/orders";
  if (userTokenStorage.getAccessToken()) return "/user/dashboard";
  return "";
}

// One screen without scrolling in the app and on phones; a scrolling site with
// prices on a desktop. The app never renders the site at any size, because
// Google Play has rules on showing prices inside apps (D-13).
export function LandingPage({ offers }: { offers: PublicOffers }) {
  const router = useRouter();
  const [demoOpen, setDemoOpen] = useState(false);
  // null on the server and while hydrating: not known yet, so nothing is shown.
  const home = useSyncExternalStore<string | null>(noUpdates, homeOfSignedInUser, () => null);
  const inApp = useSyncExternalStore(noUpdates, isInNativeShell, () => false);

  useEffect(() => {
    if (home) router.replace(home);
  }, [home, router]);

  const openDemo = () => setDemoOpen(true);

  return (
    <div className={cn("flex-1", home !== "" && "invisible")}>
      <AppIntro className={inApp ? undefined : "site:hidden"} paused={demoOpen} onRequestDemo={openDemo} />
      {!inApp && <WebLanding offers={offers} className="hidden site:block" onRequestDemo={openDemo} />}
      <DemoRequestDialog open={demoOpen} onOpenChange={setDemoOpen} source={inApp ? "app" : "web"} />
    </div>
  );
}
