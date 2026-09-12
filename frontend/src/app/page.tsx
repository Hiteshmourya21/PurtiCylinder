"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { adminTokenStorage } from "@/utils/api/tokenStorage";

// Root "/" is a thin redirect for now — once a public marketing/landing page
// exists (see futureImprovement.md) this becomes that page instead. Only the
// admin portal exists in this foundation phase, so it's the only target.
export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    const hasToken = !!adminTokenStorage.getAccessToken();
    router.replace(hasToken ? "/admin/dashboard" : "/admin/login");
  }, [router]);

  return null;
}
