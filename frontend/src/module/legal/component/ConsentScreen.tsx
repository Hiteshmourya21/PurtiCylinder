"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { LEGAL_VERSION } from "@/constant/legal";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "@/module/shell/component/LanguageToggle";
import type { LegalConsent, User } from "@/types";
import { CONSENT_POINTS } from "../content/consent";

const DOCUMENTS = [
  { href: "/terms", label: "Terms of Use" },
  { href: "/privacy", label: "Privacy Policy" },
];

interface ConsentScreenProps {
  user: User;
  isPending: boolean;
  onAgree: (consent: Pick<LegalConsent, "version" | "locale">) => void;
  onSignOut: () => void;
  /** Each portal's own delete card, for someone who doesn't agree. */
  deleteAccount: ReactNode;
}

// Shown instead of the portal until the person agrees. Most accounts are made
// by someone else, so this is the first time they are asked.
export function ConsentScreen({ user, isPending, onAgree, onSignOut, deleteAccount }: ConsentScreenProps) {
  const { t, locale } = useTranslation();
  const [isChecked, setIsChecked] = useState(false);
  const [hasDeclined, setHasDeclined] = useState(false);
  const isUpdate = !!user.legalConsent;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="dark bg-sidebar pt-[env(safe-area-inset-top)] text-foreground">
        <div className="mx-auto flex h-14 w-full max-w-lg items-center justify-between gap-2 px-4">
          <Brand name="CylinderKhata" />
          <LanguageToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 space-y-5 px-4 py-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-balance">
            {isUpdate ? t("Our terms have changed") : t("Before you start, {{name}}", { name: user.name })}
          </h1>
          <p className="text-muted-foreground">{t("This is how your details are used here.")}</p>
        </div>

        <ul className="list-disc space-y-2.5 pl-5">
          {CONSENT_POINTS[user.role]?.map((point) => (
            <li key={point}>{t(point)}</li>
          ))}
        </ul>

        <ul className="divide-y rounded-xl border bg-card">
          {DOCUMENTS.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-12 items-center justify-between gap-3 px-4 font-medium">
                {t(label)} <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>

        {hasDeclined && (
          <section className="space-y-4" aria-live="polite">
            <p>{t("You can't use CylinderKhata without agreeing. Log out to decide later, or delete your account.")}</p>
            <Button variant="outline" className="h-12 w-full" onClick={onSignOut}>
              {t("Log out")}
            </Button>
            {deleteAccount}
          </section>
        )}
      </main>

      <footer className="sticky bottom-0 border-t bg-card pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-lg space-y-3 px-4 pt-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <Checkbox
              className="size-5"
              checked={isChecked}
              onCheckedChange={(checked) => setIsChecked(checked === true)}
            />
            <span>
              {user.role === "delivery_agent"
                ? t("I am 18 or older. I agree to the Terms of Use, the Privacy Policy and the use of my location.")
                : t("I am 18 or older. I agree to the Terms of Use and the Privacy Policy.")}
            </span>
          </label>
          <div className="flex gap-2">
            {!hasDeclined && (
              <Button variant="ghost" className="h-12" onClick={() => setHasDeclined(true)}>
                {t("I don't agree")}
              </Button>
            )}
            <Button
              className="h-12 flex-1"
              disabled={!isChecked || isPending}
              onClick={() => onAgree({ version: LEGAL_VERSION, locale })}
            >
              {t("Agree and continue")}
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
