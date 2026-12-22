"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PortalLoading } from "@/components/PortalLoading";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setUserPortalUser, clearUserPortalUser } from "@/redux/slices/userPortalUser/userPortalUserSlice";
import { useUserMeApi } from "@/hooks/api/auth/useUserMeApi";
import { useUserThemeApi } from "@/hooks/api/theme/useUserThemeApi";
import { userTokenStorage } from "@/utils/api/tokenStorage";
import { useRealtimeInvalidation } from "@/hooks/realtime/useRealtimeInvalidation";
import { useDeviceTokenRegistration } from "@/hooks/push/useDeviceTokenRegistration";
import { useNotificationTapNavigation } from "@/hooks/push/useNotificationTapNavigation";
import { useUserRegisterDeviceTokenApi } from "@/hooks/api/users/useUserRegisterDeviceTokenApi";
import { UserConsent } from "@/module/legal/component/UserConsent";
import { hasAgreedToLegal } from "@/module/legal/util/consent";
import { RemoteThemeApplier } from "./RemoteThemeApplier";

// Session bootstrap for the customer (/user) portal — mirrors
// AdminAuthWrapper's pattern with its own slice, own token storage, and its
// own redirect target.
export function UserAuthWrapper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthChecked } = useAppSelector((state) => state.userPortalUser);
  const hasToken = typeof window !== "undefined" && !!userTokenStorage.getAccessToken();

  const { data, error, isError, isSuccess, isPaused, refetch } = useUserMeApi(hasToken);
  const { data: theme } = useUserThemeApi(!!user);
  useRealtimeInvalidation(userTokenStorage, !!user);
  // Until this person agrees, the portal stays closed: no alerts are set up and
  // nothing inside it (location, attendance) starts.
  const hasAgreed = hasAgreedToLegal(user);
  const registerDeviceToken = useUserRegisterDeviceTokenApi();
  useDeviceTokenRegistration(registerDeviceToken.mutate, hasAgreed);
  useNotificationTapNavigation("/user", hasAgreed);

  useEffect(() => {
    if (!hasToken) {
      dispatch(clearUserPortalUser());
      router.replace("/user/login");
      return;
    }
    if (isSuccess && data) {
      dispatch(setUserPortalUser(data));
    }
    // Only a definitive 401/403 means the session is actually dead — see
    // AdminAuthWrapper.tsx for the full rationale (a network blip/timeout/5xx
    // must not force a logout of a still-valid refresh token).
    if (isError && (error?.statusCode === 401 || error?.statusCode === 403)) {
      userTokenStorage.clear();
      dispatch(clearUserPortalUser());
      router.replace("/user/login");
    }
  }, [hasToken, isSuccess, isError, data, error, dispatch, router]);

  if (!isAuthChecked || !user) {
    return <PortalLoading error={error} isStuck={isError || isPaused} onRetry={refetch} />;
  }

  return (
    <>
      <RemoteThemeApplier data={theme} />
      {hasAgreed ? children : <UserConsent user={user} />}
    </>
  );
}
