"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useAppSelector, useAppDispatch } from "@/redux/hooks";
import { clearDeliveryPortalUser } from "@/redux/slices/deliveryPortalUser/deliveryPortalUserSlice";
import { useDeliveryAgencyConfigurationApi } from "@/hooks/api/agency/useDeliveryAgencyConfigurationApi";
import { useDeliveryLogoutApi } from "@/hooks/api/auth/useDeliveryLogoutApi";
import { deliveryTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { DeliveryNotificationsBell } from "./DeliveryNotificationsBell";
import { AvailabilityToggle } from "./AvailabilityToggle";
import { LocationSharingToggle } from "./LocationSharingToggle";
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
  const logoutMutation = useDeliveryLogoutApi();

  useEffect(() => {
    if (agencyName) document.title = agencyName;
  }, [agencyName]);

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
        <div className="truncate p-4 text-lg font-semibold">{agencyName ?? "PurtiCylinder"}</div>
        <NavLinks />
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b px-4">
          <div className="flex items-center gap-2">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-56 bg-sidebar p-0 text-sidebar-foreground">
                <SheetTitle className="truncate p-4 text-lg font-semibold">{agencyName ?? "PurtiCylinder"}</SheetTitle>
                <NavLinks onNavigate={() => setMobileNavOpen(false)} />
              </SheetContent>
            </Sheet>
            <div className="text-sm text-muted-foreground">
              {t("Welcome")}, {user?.name}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LocationSharingToggle hasLiveTracking={agencyConfig?.features.liveTracking ?? false} />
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
          className="flex-1 animate-in fade-in slide-in-from-bottom-2 p-4 duration-300 sm:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
