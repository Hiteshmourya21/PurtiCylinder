"use client";

import { type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { clearUtilityUser } from "@/redux/slices/utilityUser/utilityUserSlice";
import { utilityTokenStorage } from "@/utils/api/tokenStorage";
import { AppShell } from "./AppShell";
import { UTILITY_BOTTOM_NAV_ITEMS, UTILITY_NAV_ITEMS } from "../constant/utilityNavigation";

export function UtilityShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.utilityUser.user);

  function handleLogout() {
    utilityTokenStorage.clear();
    dispatch(clearUtilityUser());
    router.replace("/utility/login");
  }

  return (
    <AppShell
      brand="CylinderKhata"
      userName={user?.name}
      navItems={UTILITY_NAV_ITEMS}
      bottomNavItems={UTILITY_BOTTOM_NAV_ITEMS}
      onLogout={handleLogout}
    >
      {children}
    </AppShell>
  );
}
