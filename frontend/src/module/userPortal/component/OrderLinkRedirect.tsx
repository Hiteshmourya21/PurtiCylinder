"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AFTER_LOGIN, ORDER_AGAIN_PATH } from "@/constant/orderLink";
import { userTokenStorage } from "@/utils/api/tokenStorage";

export function OrderLinkRedirect() {
  const router = useRouter();

  useEffect(() => {
    const isSignedIn = !!userTokenStorage.getAccessToken();
    router.replace(isSignedIn ? ORDER_AGAIN_PATH : `/user/login?next=${AFTER_LOGIN.order}`);
  }, [router]);

  return null;
}
