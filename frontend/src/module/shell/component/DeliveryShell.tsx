"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { clearDeliveryPortalUser } from "@/redux/slices/deliveryPortalUser/deliveryPortalUserSlice";
import { useQueryClient } from "@tanstack/react-query";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryLogoutApi } from "@/hooks/api/auth/useDeliveryLogoutApi";
import { autoClockIn } from "@/hooks/api/attendance/useDeliveryAttendanceApi";
import { deliveryTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { startActivityEventBatcher } from "@/utils/activityEventBatcher";
import { captureLocation } from "@/utils/captureLocation";
import { AppShell } from "./AppShell";
import { DeliveryNotificationsBell } from "./DeliveryNotificationsBell";
import { AvailabilityToggle } from "./AvailabilityToggle";
import { LocationSharingToggle } from "./LocationSharingToggle";
import { DELIVERY_BOTTOM_NAV_ITEMS, DELIVERY_NAV_ITEMS } from "../constant/deliveryNavigation";

export function DeliveryShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.deliveryPortalUser.user);
  const { data: agencyConfig } = useDeliveryAgencyConfigurationApi();
  const agencyName = agencyConfig?.agency.name;
  const hasManagingPro = agencyConfig?.features.managingPro ?? false;
  const logoutMutation = useDeliveryLogoutApi();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (agencyName) document.title = agencyName;
  }, [agencyName]);

  // App-active/navigation activity evidence — starts once per shell mount
  // (this component stays mounted for the whole delivery-portal session).
  useEffect(() => startActivityEventBatcher(), []);

  // Auto clock-in, once per app open (see AttendanceService.autoClockIn —
  // idempotent, only ever starts the day's first session). Silent by
  // design (no toast, no loading UI), matching "no manual Clock In button
  // for the first session of the day" — see autoClockIn's own comment for
  // why it bypasses the toast-on-error mutation wrapper.
  useEffect(() => {
    if (!hasManagingPro) return;
    let cancelled = false;
    (async () => {
      const location = await captureLocation();
      if (cancelled) return;
      const result = await autoClockIn(location ?? {});
      if (result) queryClient.invalidateQueries({ queryKey: ["delivery", "attendance"] });
    })();
    return () => {
      cancelled = true;
    };
  }, [hasManagingPro, queryClient]);

  function handleLogout() {
    logoutMutation.mutate({ platform: currentPlatform() });
    notifyNative({ type: "LOGGED_OUT" });
    deliveryTokenStorage.clear();
    dispatch(clearDeliveryPortalUser());
    router.replace("/delivery/login");
  }

  return (
    <AppShell
      brand={agencyName ?? "CylinderKhata"}
      userName={user?.name}
      navItems={DELIVERY_NAV_ITEMS}
      bottomNavItems={DELIVERY_BOTTOM_NAV_ITEMS}
      tools={
        <>
          <LocationSharingToggle
            hasLiveTracking={agencyConfig?.features.liveTracking ?? false}
            hasDeliveryPro={agencyConfig?.features.deliveryPro ?? false}
          />
          <AvailabilityToggle />
          <DeliveryNotificationsBell />
        </>
      }
      onLogout={handleLogout}
    >
      {children}
    </AppShell>
  );
}
