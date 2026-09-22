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
import { clearAdminUser } from "@/redux/slices/adminUser/adminUserSlice";
import { useAgencyConfigurationApi } from "@/hooks/api/agency/useAgencyConfigurationApi";
import { useLogoutApi } from "@/hooks/api/auth/useLogoutApi";
import { adminTokenStorage } from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationsBell } from "./NotificationsBell";
import { BottomNav } from "./BottomNav";
import { ADMIN_NAV_ITEMS, ADMIN_BOTTOM_NAV_ITEMS } from "../constant/navigation";

function NavLinks({
  onNavigate,
  features,
  isManager,
}: {
  onNavigate?: () => void;
  features?: Record<string, boolean>;
  isManager?: boolean;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const items = ADMIN_NAV_ITEMS.filter(
    (item) => !item.requiresFeature || (features?.[item.requiresFeature] ?? item.featureDefault ?? true),
  ).filter((item) => !isManager || item.managerVisible);

  return (
    <nav className="flex flex-col gap-1 px-2">
      {items.map((item) => {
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

export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.adminUser.user);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { data: agencyConfig } = useAgencyConfigurationApi();
  const agencyName = agencyConfig?.agency.name;
  const logoutMutation = useLogoutApi();
  const isManager = user?.role === "manager";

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

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 border-r bg-sidebar text-sidebar-foreground md:block">
        <div className="truncate p-4 text-lg font-semibold">{agencyName ?? "CylinderKhata"}</div>
        <NavLinks features={agencyConfig?.features} isManager={isManager} />
      </aside>
      {/* The sidebar drawer is now opened only from BottomNav's "Menu" tab on
          mobile (no header trigger) — kept as a controlled Sheet with no
          SheetTrigger of its own. */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-56 bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="truncate p-4 text-lg font-semibold">{agencyName ?? "CylinderKhata"}</SheetTitle>
          <NavLinks
            onNavigate={() => setMobileNavOpen(false)}
            features={agencyConfig?.features}
            isManager={isManager}
          />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b px-4">
          <div className="min-w-0 text-sm text-muted-foreground">
            {t("Welcome")}, {user?.name}
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <LanguageToggle />
            <ThemeToggle />
            <Button type="button" variant="ghost" size="icon" onClick={handleLogout} aria-label="Logout">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main
          key={pathname}
          className="min-w-0 flex-1 animate-in fade-in slide-in-from-bottom-2 p-6 pb-24 duration-300 md:pb-6"
        >
          {children}
        </main>
      </div>
      <BottomNav items={ADMIN_BOTTOM_NAV_ITEMS} onMenuClick={() => setMobileNavOpen(true)} />
    </div>
  );
}
