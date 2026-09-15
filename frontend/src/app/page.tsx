"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { adminTokenStorage, deliveryTokenStorage, userTokenStorage } from "@/utils/api/tokenStorage";

// Root "/" is a thin redirect for now — once a public marketing/landing page
// exists (see futureImprovement.md) this becomes that page instead.
//
// Checks every portal's own token storage (not just admin's) before
// deciding where to send the visitor: each portal keeps its own
// pc_<portal>_* localStorage keys (see tokenStorage.ts), so a delivery
// agent or customer who's actually logged in must not get bounced to
// /admin/login just because they aren't an admin — that previously read as
// "login not persisting" whenever anyone but an admin opened the bare
// domain (including the native app shell's default landing URL).
export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    if (adminTokenStorage.getAccessToken()) {
      router.replace("/admin/dashboard");
    } else if (deliveryTokenStorage.getAccessToken()) {
      router.replace("/delivery/orders");
    } else if (userTokenStorage.getAccessToken()) {
      router.replace("/user/dashboard");
    } else {
      router.replace("/admin/login");
    }
  }, [router]);

  return null;
}
