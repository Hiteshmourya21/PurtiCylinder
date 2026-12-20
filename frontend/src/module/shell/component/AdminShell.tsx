"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { clearAdminUser } from "@/redux/slices/adminUser/adminUserSlice";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useManagerCan } from "@/hooks/utilities/useManagerCan";
import { GlobalSearch } from "@/module/search/component/GlobalSearch";
import { useLogoutApi } from "@/hooks/api/auth/useLogoutApi";
import { adminTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { AppShell } from "./AppShell";
import { NotificationsBell } from "./NotificationsBell";
import { ADMIN_NAV_ITEMS, ADMIN_BOTTOM_NAV_ITEMS, isOnPlan } from "../constant/navigation";

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.adminUser.user);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const agencyName = agencyConfig?.agency.name;
  const logoutMutation = useLogoutApi();
  const isManager = user?.role === "manager";
  const can = useManagerCan();

  useEffect(() => {
    if (agencyName) document.title = agencyName;
  }, [agencyName]);

  function handleLogout() {
    // Fire-and-forget — the local session clear below must always happen,
    // even if this call fails (offline, server error, etc.).
    logoutMutation.mutate({ platform: currentPlatform() });
    notifyNative({ type: "LOGGED_OUT" });
    adminTokenStorage.clear();
    dispatch(clearAdminUser());
    router.replace("/admin/login");
  }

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
      onLogout={handleLogout}
    >
      {children}
    </AppShell>
  );
}
