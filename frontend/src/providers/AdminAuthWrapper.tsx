"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setAdminUser, clearAdminUser } from "@/redux/slices/adminUser/adminUserSlice";
import { useMeApi } from "@/hooks/api/auth/useMeApi";
import { useThemeApi } from "@/hooks/api/theme/useThemeApi";
import { adminTokenStorage } from "@/utils/api/tokenStorage";
import { useRealtimeInvalidation } from "@/hooks/realtime/useRealtimeInvalidation";
import { useDeviceTokenRegistration } from "@/hooks/push/useDeviceTokenRegistration";
import { useNotificationTapNavigation } from "@/hooks/push/useNotificationTapNavigation";
import { useRegisterDeviceTokenApi } from "@/hooks/api/users/useRegisterDeviceTokenApi";
import { RemoteThemeApplier } from "./RemoteThemeApplier";

// Session bootstrap for the admin portal: calls GET /auth/me and blocks
// render until resolved, then either populates the adminUser slice or
// redirects to /admin/login. Mirrors the reference project's AuthWrapper
// pattern — the /user, /delivery, /utility portals get their own instance of
// this same pattern when those portals are built (own slice, own redirect
// target) — see frontend.md.
export function AdminAuthWrapper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthChecked } = useAppSelector((state) => state.adminUser);
  const hasToken = typeof window !== "undefined" && !!adminTokenStorage.getAccessToken();

  const { data, isError, isSuccess } = useMeApi(hasToken);
  const { data: theme } = useThemeApi(!!user);
  useRealtimeInvalidation(adminTokenStorage, !!user);
  const registerDeviceToken = useRegisterDeviceTokenApi();
  useDeviceTokenRegistration(registerDeviceToken.mutate, !!user);
  useNotificationTapNavigation("/admin", !!user);

  useEffect(() => {
    if (!hasToken) {
      dispatch(clearAdminUser());
      router.replace("/admin/login");
      return;
    }
    if (isSuccess && data) {
      dispatch(setAdminUser(data));
    }
    if (isError) {
      adminTokenStorage.clear();
      dispatch(clearAdminUser());
      router.replace("/admin/login");
    }
  }, [hasToken, isSuccess, isError, data, dispatch, router]);

  if (!isAuthChecked || !user) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <>
      <RemoteThemeApplier data={theme} />
      {children}
    </>
  );
}
