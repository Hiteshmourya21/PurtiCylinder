"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PortalLoading } from "@/components/PortalLoading";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setDeliveryPortalUser, clearDeliveryPortalUser } from "@/redux/slices/deliveryPortalUser/deliveryPortalUserSlice";
import { useDeliveryMeApi } from "@/hooks/api/auth/useDeliveryMeApi";
import { useDeliveryThemeApi } from "@/hooks/api/theme/useDeliveryThemeApi";
import { deliveryTokenStorage } from "@/utils/api/tokenStorage";
import { useRealtimeInvalidation } from "@/hooks/realtime/useRealtimeInvalidation";
import { useDeviceTokenRegistration } from "@/hooks/push/useDeviceTokenRegistration";
import { useNotificationTapNavigation } from "@/hooks/push/useNotificationTapNavigation";
import { useDeliveryRegisterDeviceTokenApi } from "@/hooks/api/users/useDeliveryRegisterDeviceTokenApi";
import { DeliveryConsent } from "@/module/legal/component/DeliveryConsent";
import { hasAgreedToLegal } from "@/module/legal/util/consent";
import { RemoteThemeApplier } from "./RemoteThemeApplier";

// Session bootstrap for the delivery-agent (/delivery) portal — mirrors
// AdminAuthWrapper's pattern with its own slice, own token storage, and its
// own redirect target.
export function DeliveryAuthWrapper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthChecked } = useAppSelector((state) => state.deliveryPortalUser);
  const hasToken = typeof window !== "undefined" && !!deliveryTokenStorage.getAccessToken();

  const { data, error, isError, isSuccess, isPaused, refetch } = useDeliveryMeApi(hasToken);
  const { data: theme } = useDeliveryThemeApi(!!user);
  useRealtimeInvalidation(deliveryTokenStorage, !!user);
  // Until this person agrees, the portal stays closed: no alerts are set up and
  // nothing inside it (location, attendance) starts.
  const hasAgreed = hasAgreedToLegal(user);
  const registerDeviceToken = useDeliveryRegisterDeviceTokenApi();
  useDeviceTokenRegistration(registerDeviceToken.mutate, hasAgreed);
  useNotificationTapNavigation("/delivery", hasAgreed);

  useEffect(() => {
    if (!hasToken) {
      dispatch(clearDeliveryPortalUser());
      router.replace("/delivery/login");
      return;
    }
    if (isSuccess && data) {
      dispatch(setDeliveryPortalUser(data));
    }
    // Only a definitive 401/403 means the session is actually dead — see
    // AdminAuthWrapper.tsx for the full rationale (a network blip/timeout/5xx
    // must not force a logout of a still-valid refresh token).
    if (isError && (error?.statusCode === 401 || error?.statusCode === 403)) {
      deliveryTokenStorage.clear();
      dispatch(clearDeliveryPortalUser());
      router.replace("/delivery/login");
    }
  }, [hasToken, isSuccess, isError, data, error, dispatch, router]);

  if (!isAuthChecked || !user) {
    return <PortalLoading error={error} isStuck={isError || isPaused} onRetry={refetch} />;
  }

  return (
    <>
      <RemoteThemeApplier data={theme} />
      {hasAgreed ? children : <DeliveryConsent user={user} />}
    </>
  );
}
