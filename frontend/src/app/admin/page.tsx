"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { adminTokenStorage } from "@/utils/api/tokenStorage";

export default function AdminRootPage() {
  const router = useRouter();

  useEffect(() => {
    const hasToken = !!adminTokenStorage.getAccessToken();
    router.replace(hasToken ? "/admin/dashboard" : "/admin/login");
  }, [router]);

  return null;
}
