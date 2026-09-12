"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { deliveryTokenStorage } from "@/utils/api/tokenStorage";

export default function DeliveryRootPage() {
  const router = useRouter();

  useEffect(() => {
    const hasToken = !!deliveryTokenStorage.getAccessToken();
    router.replace(hasToken ? "/delivery/orders" : "/delivery/login");
  }, [router]);

  return null;
}
