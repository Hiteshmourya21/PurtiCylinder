"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { clearUserPortalUser } from "@/redux/slices/userPortalUser/userPortalUserSlice";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { useUserLogoutApi } from "@/hooks/api/auth/useUserLogoutApi";
import { userTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { AppShell } from "./AppShell";
import { UserNotificationsBell } from "./UserNotificationsBell";
import { USER_NAV_ITEMS } from "../constant/userNavigation";
import type { NavItem } from "../constant/navigation";

function visibleNavItems(features: Record<string, boolean> | undefined): NavItem[] {
  return USER_NAV_ITEMS.filter(
    (item) => !item.requiresFeature || (features?.[item.requiresFeature] ?? item.featureDefault ?? true),
  );
}

export function UserShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.userPortalUser.user);
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const agencyName = agencyConfig?.agency.name;
  const logoutMutation = useUserLogoutApi();

  useEffect(() => {
    if (agencyName) document.title = agencyName;
  }, [agencyName]);

  function handleLogout() {
    logoutMutation.mutate({ platform: currentPlatform() });
    notifyNative({ type: "LOGGED_OUT" });
    userTokenStorage.clear();
    dispatch(clearUserPortalUser());
    router.replace("/user/login");
  }

  const navItems = visibleNavItems(agencyConfig?.features);

  return (
    <AppShell
      brand={agencyName ?? "CylinderKhata"}
      userName={user?.name}
      navItems={navItems}
      bottomNavItems={navItems}
      tools={<UserNotificationsBell />}
      onLogout={handleLogout}
    >
      {children}
    </AppShell>
  );
}
