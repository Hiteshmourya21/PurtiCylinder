"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu as MenuIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { NavItem } from "../constant/navigation";

// Mobile-only (md:hidden) tab bar replacing the header's hamburger button —
// each portal passes its own short list of highest-frequency items; "Menu"
// is always appended and toggles the SAME sidebar Sheet the desktop <aside>
// uses, giving mobile access to everything not promoted to a tab. One item
// may set `emphasize: true` (admin's Action Center) to render as a raised
// center button instead of a regular tab, per the requested layout.
export function BottomNav({ items, onMenuClick }: { items: NavItem[]; onMenuClick: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("Primary")}
      className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-stretch border-t bg-card md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        if (item.emphasize) {
          return (
            <Link key={item.label} href={item.href} className="relative flex min-w-0 flex-1 items-center justify-center">
              <span
                className={cn(
                  "flex h-12 w-12 -translate-y-3 items-center justify-center rounded-full shadow-md ring-4 ring-card transition-colors",
                  "bg-primary text-primary-foreground",
                )}
              >
                <item.icon className="h-5 w-5" />
              </span>
              <span className="sr-only">{t(item.label)}</span>
            </Link>
          );
        }
        return (
          <Link
            key={item.label}
            href={item.href}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px]",
              active ? "font-semibold text-primary dark:text-accent-foreground" : "text-muted-foreground",
            )}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span className="w-full truncate text-center">{t(item.shortLabel ?? item.label)}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMenuClick}
        aria-label={t("Menu")}
        className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] text-muted-foreground"
      >
        <MenuIcon className="h-5 w-5 shrink-0" />
        <span className="w-full truncate text-center">{t("Menu")}</span>
      </button>
    </nav>
  );
}
