"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { userTokenStorage } from "@/utils/api/tokenStorage";

export default function UserRootPage() {
  const router = useRouter();

  useEffect(() => {
    const hasToken = !!userTokenStorage.getAccessToken();
    router.replace(hasToken ? "/user/dashboard" : "/user/login");
  }, [router]);

  return null;
}
