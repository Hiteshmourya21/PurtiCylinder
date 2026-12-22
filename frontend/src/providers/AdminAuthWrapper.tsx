"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PortalLoading } from "@/components/PortalLoading";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setAdminUser, clearAdminUser } from "@/redux/slices/adminUser/adminUserSlice";
import { useMeApi } from "@/hooks/api/auth/useMeApi";
import { useThemeApi } from "@/hooks/api/theme/useThemeApi";
import { adminTokenStorage } from "@/utils/api/tokenStorage";
import { useRealtimeInvalidation } from "@/hooks/realtime/useRealtimeInvalidation";
import { useDeviceTokenRegistration } from "@/hooks/push/useDeviceTokenRegistration";
import { useNotificationTapNavigation } from "@/hooks/push/useNotificationTapNavigation";
import { useRegisterDeviceTokenApi } from "@/hooks/api/users/useRegisterDeviceTokenApi";
import { AdminConsent } from "@/module/legal/component/AdminConsent";
import { hasAgreedToLegal } from "@/module/legal/util/consent";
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

  const { data, error, isError, isSuccess, isPaused, refetch } = useMeApi(hasToken);
  const { data: theme } = useThemeApi(!!user);
  useRealtimeInvalidation(adminTokenStorage, !!user);
  // Until this person agrees, the portal stays closed: no alerts are set up and
  // nothing inside it (location, attendance) starts.
  const hasAgreed = hasAgreedToLegal(user);
  const registerDeviceToken = useRegisterDeviceTokenApi();
  useDeviceTokenRegistration(registerDeviceToken.mutate, hasAgreed);
  useNotificationTapNavigation("/admin", hasAgreed);

  useEffect(() => {
    if (!hasToken) {
      dispatch(clearAdminUser());
      router.replace("/admin/login");
      return;
    }
    if (isSuccess && data) {
      dispatch(setAdminUser(data));
    }
    // Only a definitive 401/403 from /auth/me means the session is actually
    // dead — a network error, timeout, or 5xx (statusCode undefined/other on
    // RequestError, see utils/api/request.ts) says nothing about whether the
    // refresh token is still good, so it must not force a logout. Otherwise
    // this fires on e.g. a brief connectivity drop or a backend cold start,
    // wiping a perfectly valid session. React Query's default
    // refetchOnReconnect keeps retrying once connectivity returns, so this
    // just shows the loading state a bit longer rather than logging out.
    if (isError && (error?.statusCode === 401 || error?.statusCode === 403)) {
      adminTokenStorage.clear();
      dispatch(clearAdminUser());
      router.replace("/admin/login");
    }
  }, [hasToken, isSuccess, isError, data, error, dispatch, router]);

  if (!isAuthChecked || !user) {
    return <PortalLoading error={error} isStuck={isError || isPaused} onRetry={refetch} />;
  }

  return (
    <>
      <RemoteThemeApplier data={theme} />
      {hasAgreed ? children : <AdminConsent user={user} />}
    </>
  );
}
