"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";
import { BottomNav } from "./BottomNav";
import type { NavItem } from "../constant/navigation";

function Brand({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <svg viewBox="0 0 24 24" aria-hidden className="h-7 w-7 shrink-0">
        <rect width="24" height="24" rx="7" fill="var(--primary)" />
        <path
          d="M9.5 6h5M10.5 6v2.2M13.5 6v2.2M8 18.5h8M8 11a2.8 2.8 0 0 1 2.8-2.8h2.4A2.8 2.8 0 0 1 16 11v5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 16z"
          fill="none"
          stroke="var(--primary-foreground)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="truncate font-heading text-base font-bold">{name}</span>
    </span>
  );
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname();

  return (
    <nav aria-label={t("All pages")} className="flex flex-col gap-0.5 px-3">
      {items.map((item, index) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const startsGroup = item.group && item.group !== items[index - 1]?.group;
        return (
          <div key={item.href}>
            {startsGroup && (
              <p className="px-3 pt-4 pb-1.5 text-xs font-medium text-sidebar-foreground/60">
                {t(item.group as string)}
              </p>
            )}
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors md:min-h-9",
                active
                  ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground"
                  : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {t(item.label)}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

// The frame every signed-in portal shares: dark sidebar and top bar on
// desktop, dark top bar plus bottom tabs on a phone. Portal shells keep their
// own auth, data and logout, and pass the result in.
export function AppShell({
  brand,
  userName,
  navItems,
  bottomNavItems,
  tools,
  onLogout,
  children,
}: {
  brand: string;
  userName?: string;
  navItems: NavItem[];
  bottomNavItems: NavItem[];
  // Portal-specific header controls, such as the notification bell.
  tools?: ReactNode;
  onLogout: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar pb-4 text-sidebar-foreground md:flex">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Brand name={brand} />
        </div>
        <NavLinks items={navItems} />
      </aside>

      {/* Phones only: opened from the bottom bar's Menu tab. */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-72 gap-0 overflow-y-auto border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="flex h-16 shrink-0 items-center pr-12 pl-5 text-sidebar-foreground">
            <Brand name={brand} />
          </SheetTitle>
          <NavLinks items={navItems} onNavigate={() => setMenuOpen(false)} />
          <div className="dark mt-auto space-y-3 border-t border-sidebar-border p-4 text-sidebar-foreground">
            {userName && <p className="truncate text-sm">{userName}</p>}
            <div className="flex items-center justify-between gap-2">
              <LanguageToggle />
              <ThemeToggle />
            </div>
            <Button type="button" variant="outline" className="w-full" onClick={onLogout}>
              <LogOut className="h-4 w-4" /> {t("Log out")}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* `dark` gives the controls inside their dark-surface colours in both themes. */}
        <header className="dark sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-sidebar-border bg-sidebar px-4 text-foreground md:h-16 md:px-6">
          <div className="min-w-0 md:hidden">
            <Brand name={brand} />
          </div>
          <p className="hidden min-w-0 truncate text-sm text-muted-foreground md:block">
            {t("Welcome")}, {userName}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {tools}
            <div className="hidden items-center gap-2 md:flex">
              <LanguageToggle />
              <ThemeToggle />
              <Button type="button" variant="ghost" size="icon" onClick={onLogout} aria-label={t("Log out")}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>
        <main
          key={pathname}
          className="min-w-0 flex-1 animate-in fade-in p-4 pb-24 duration-200 motion-reduce:animate-none sm:p-6 sm:pb-24 md:pb-6"
        >
          {children}
        </main>
      </div>
      <BottomNav items={bottomNavItems} onMenuClick={() => setMenuOpen(true)} />
    </div>
  );
}
