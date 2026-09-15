"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setUserPortalUser, clearUserPortalUser } from "@/redux/slices/userPortalUser/userPortalUserSlice";
import { useUserMeApi } from "@/hooks/api/auth/useUserMeApi";
import { useUserThemeApi } from "@/hooks/api/theme/useUserThemeApi";
import { userTokenStorage } from "@/utils/api/tokenStorage";
import { useRealtimeInvalidation } from "@/hooks/realtime/useRealtimeInvalidation";
import { useDeviceTokenRegistration } from "@/hooks/push/useDeviceTokenRegistration";
import { useNotificationTapNavigation } from "@/hooks/push/useNotificationTapNavigation";
import { useUserRegisterDeviceTokenApi } from "@/hooks/api/users/useUserRegisterDeviceTokenApi";
import { RemoteThemeApplier } from "./RemoteThemeApplier";

// Session bootstrap for the customer (/user) portal — mirrors
// AdminAuthWrapper's pattern with its own slice, own token storage, and its
// own redirect target.
export function UserAuthWrapper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthChecked } = useAppSelector((state) => state.userPortalUser);
  const hasToken = typeof window !== "undefined" && !!userTokenStorage.getAccessToken();

  const { data, isError, isSuccess } = useUserMeApi(hasToken);
  const { data: theme } = useUserThemeApi(!!user);
  useRealtimeInvalidation(userTokenStorage, !!user);
  const registerDeviceToken = useUserRegisterDeviceTokenApi();
  useDeviceTokenRegistration(registerDeviceToken.mutate, !!user);
  useNotificationTapNavigation("/user", !!user);

  useEffect(() => {
    if (!hasToken) {
      dispatch(clearUserPortalUser());
      router.replace("/user/login");
      return;
    }
    if (isSuccess && data) {
      dispatch(setUserPortalUser(data));
    }
    if (isError) {
      userTokenStorage.clear();
      dispatch(clearUserPortalUser());
      router.replace("/user/login");
    }
  }, [hasToken, isSuccess, isError, data, dispatch, router]);

  if (!isAuthChecked || !user) {
    return <div className="flex h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <>
      <RemoteThemeApplier data={theme} />
      {children}
    </>
  );
}
