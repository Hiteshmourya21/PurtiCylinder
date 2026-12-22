"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { utilityTokenStorage } from "@/utils/api/tokenStorage";

export default function UtilityRootPage() {
  const router = useRouter();

  useEffect(() => {
    const hasToken = !!utilityTokenStorage.getAccessToken();
    router.replace(hasToken ? "/utility/dashboard" : "/utility/login");
  }, [router]);

  return null;
}
