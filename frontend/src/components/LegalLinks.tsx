"use client";

import Link from "next/link";
import { LEGAL_PAGES } from "@/constant/legal";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";

export function LegalLinks({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t("Legal pages")}
      className={cn("flex flex-wrap items-center justify-center gap-x-5 text-sm text-muted-foreground", className)}
    >
      {LEGAL_PAGES.map((page) => (
        <Link key={page.href} href={page.href} className="py-2 underline-offset-4 hover:underline">
          {t(page.label)}
        </Link>
      ))}
    </nav>
  );
}
