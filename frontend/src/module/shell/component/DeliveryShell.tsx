"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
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
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { DeliveryNotificationsBell } from "./DeliveryNotificationsBell";
import { AvailabilityToggle } from "./AvailabilityToggle";
import { LocationSharingToggle } from "./LocationSharingToggle";
import { BottomNav } from "./BottomNav";
import { DELIVERY_NAV_ITEMS } from "../constant/deliveryNavigation";

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1 px-2">
      {DELIVERY_NAV_ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <item.icon className="h-4 w-4" />
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}

export function DeliveryShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.deliveryPortalUser.user);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 border-r bg-sidebar text-sidebar-foreground md:block">
        <div className="truncate p-4 text-lg font-semibold">{agencyName ?? "CylinderKhata"}</div>
        <NavLinks />
      </aside>
      {/* Opened only from BottomNav's "Menu" tab on mobile — no header trigger. */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-56 bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="truncate p-4 text-lg font-semibold">{agencyName ?? "CylinderKhata"}</SheetTitle>
          <NavLinks onNavigate={() => setMobileNavOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b px-4">
          <div className="min-w-0 text-sm text-muted-foreground">
            {t("Welcome")}, {user?.name}
          </div>
          <div className="flex items-center gap-2">
            <LocationSharingToggle
              hasLiveTracking={agencyConfig?.features.liveTracking ?? false}
              hasDeliveryPro={agencyConfig?.features.deliveryPro ?? false}
            />
            <AvailabilityToggle />
            <DeliveryNotificationsBell />
            <LanguageToggle />
            <ThemeToggle />
            <Button type="button" variant="ghost" size="icon" onClick={handleLogout} aria-label="Logout">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main
          key={pathname}
          className="min-w-0 flex-1 animate-in fade-in slide-in-from-bottom-2 p-4 pb-24 duration-300 sm:p-6 md:pb-6"
        >
          {children}
        </main>
      </div>
      <BottomNav items={DELIVERY_NAV_ITEMS} onMenuClick={() => setMobileNavOpen(true)} />
    </div>
  );
}
