"use client";

import Link from "next/link";
import { useTranslation } from "@/hooks/utilities/useTranslation";

const PORTALS = [
  { key: "admin", label: "Agency Admin", href: "/admin/login" },
  { key: "user", label: "Customer", href: "/user/login" },
  { key: "delivery", label: "Delivery Agent", href: "/delivery/login" },
] as const;

// Lets someone who landed on the wrong tenant-portal login page (bookmark,
// shared link, muscle memory) get to the right one in one click, instead of
// hand-editing the URL. Utility (platform-staff) login is intentionally not
// listed here — different audience, not something a tenant user should be
// bounced toward.
export function PortalSwitchLinks({ current }: { current: "admin" | "user" | "delivery" }) {
  const { t } = useTranslation();
  const others = PORTALS.filter((p) => p.key !== current);

  return (
    <p className="mt-4 text-center text-sm text-muted-foreground">
      {t("Looking for a different login?")}{" "}
      {others.map((portal, i) => (
        <span key={portal.key}>
          <Link href={portal.href} className="text-primary hover:underline">
            {t(portal.label)}
          </Link>
          {i < others.length - 1 ? " · " : ""}
        </span>
      ))}
    </p>
  );
}
