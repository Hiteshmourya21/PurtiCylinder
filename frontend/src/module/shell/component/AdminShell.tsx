"use client";

import { useEffect, type ReactNode } from "react";
import { useAppSelector } from "@/redux/hooks";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useManagerCan } from "@/hooks/utilities/useManagerCan";
import { GlobalSearch } from "@/module/search/component/GlobalSearch";
import { useAdminSignOut } from "@/hooks/utilities/useSignOut";
import { AppShell } from "./AppShell";
import { NotificationsBell } from "./NotificationsBell";
import { ADMIN_NAV_ITEMS, ADMIN_BOTTOM_NAV_ITEMS, isOnPlan } from "../constant/navigation";

export function AdminShell({ children }: { children: ReactNode }) {
  const user = useAppSelector((state) => state.adminUser.user);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const agencyName = agencyConfig?.agency.name;
  const signOut = useAdminSignOut();
  const isManager = user?.role === "manager";
  const can = useManagerCan();

  useEffect(() => {
    if (agencyName) document.title = agencyName;
  }, [agencyName]);

  const navItems = ADMIN_NAV_ITEMS.filter(
    (item) =>
      isOnPlan(item, agencyConfig?.features) &&
      (!isManager || (item.managerVisible && (!item.managerPermission || can(item.managerPermission)))),
  );

  return (
    <AppShell
      brand={agencyName ?? "CylinderKhata"}
      userName={user?.name}
      navItems={navItems}
      bottomNavItems={ADMIN_BOTTOM_NAV_ITEMS}
      tools={
        <>
          <GlobalSearch pages={navItems} canAddPeople={!isManager} />
          <NotificationsBell />
        </>
      }
      onLogout={() => signOut()}
    >
      {children}
    </AppShell>
  );
}
