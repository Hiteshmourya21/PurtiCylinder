"use client";

import { useEffect, type ReactNode } from "react";
import { useAppSelector } from "@/redux/hooks";
import { useUserAgencyConfigurationApi } from "@/hooks/api/agency/useUserAgencyConfigurationApi";
import { useUserSignOut } from "@/hooks/utilities/useSignOut";
import { AppShell } from "./AppShell";
import { UserNotificationsBell } from "./UserNotificationsBell";
import { USER_NAV_ITEMS } from "../constant/userNavigation";
import { isOnPlan, type NavItem } from "../constant/navigation";

function visibleNavItems(features: Record<string, boolean> | undefined): NavItem[] {
  return USER_NAV_ITEMS.filter((item) => isOnPlan(item, features));
}

export function UserShell({ children }: { children: ReactNode }) {
  const user = useAppSelector((state) => state.userPortalUser.user);
  const { data: agencyConfig } = useUserAgencyConfigurationApi();
  const agencyName = agencyConfig?.agency.name;
  const signOut = useUserSignOut();

  useEffect(() => {
    if (agencyName) document.title = agencyName;
  }, [agencyName]);

  const navItems = visibleNavItems(agencyConfig?.features);

  return (
    <AppShell
      brand={agencyName ?? "CylinderKhata"}
      userName={user?.name}
      navItems={navItems}
      bottomNavItems={navItems}
      tools={<UserNotificationsBell />}
      onLogout={() => signOut()}
    >
      {children}
    </AppShell>
  );
}
