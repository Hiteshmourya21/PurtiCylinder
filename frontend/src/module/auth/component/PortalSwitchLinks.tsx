"use client";

import Link from "next/link";
import { Building2, User, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";

const PORTALS = [
  { key: "admin", label: "Agency Admin", href: "/admin/login", icon: Building2 },
  { key: "user", label: "Customer", href: "/user/login", icon: User },
  { key: "delivery", label: "Delivery Agent", href: "/delivery/login", icon: Truck },
] as const;

// A segmented tab row rather than a plain "looking for a different login?"
// footnote (revised 2026-09-21 — the ask was "make it obvious which login
// we're on," not just "make it possible to get to another one"). The
// current portal renders as a filled, non-clickable tab; the others are
// links. Utility (platform-staff) login is intentionally not listed here —
// different audience, not something a tenant user should be bounced
// toward. A manager doesn't get its own tab — they log in through the same
// Agency Admin form/tab as an admin (see LoginForm.tsx's role check).
export function PortalSwitchLinks({ current }: { current: "admin" | "user" | "delivery" }) {
  const { t } = useTranslation();

  return (
    <div className="mt-4 space-y-1.5">
      <p className="text-center text-xs text-muted-foreground">{t("Choose your login")}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {PORTALS.map((portal) => {
          const isCurrent = portal.key === current;
          const Icon = portal.icon;
          const content = (
            <>
              <Icon className="h-4 w-4" />
              <span className="text-xs font-medium">{t(portal.label)}</span>
            </>
          );
          return isCurrent ? (
            <div
              key={portal.key}
              aria-current="page"
              className="flex flex-col items-center gap-1 rounded-md border border-primary bg-primary/10 px-2 py-2 text-foreground [&_svg]:text-primary"
            >
              {content}
            </div>
          ) : (
            <Link
              key={portal.key}
              href={portal.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-muted-foreground",
                "transition-colors hover:border-primary/50 hover:bg-accent hover:text-foreground",
              )}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
