"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Brand } from "@/components/Brand";
import { LegalLinks } from "@/components/LegalLinks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "@/module/shell/component/LanguageToggle";
import { FEATURES, LOGIN_HREF } from "../constant/landing";
import { toOfferCards, type PublicOffers } from "../util/offers";
import { Cylinder } from "./Cylinder";

const wide = "mx-auto w-full max-w-6xl px-6 lg:px-8";

export function WebLanding({
  offers,
  className,
  onRequestDemo,
}: {
  offers: PublicOffers;
  className?: string;
  onRequestDemo: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className={cn("bg-card text-card-foreground", className)}>
      <header className="dark sticky top-0 z-30 bg-sidebar text-foreground">
        <div className={cn(wide, "flex h-16 items-center gap-6")}>
          <div className="mr-auto">
            <Brand name="CylinderKhata" />
          </div>
          <nav aria-label={t("On this page")} className="flex gap-6 text-sm font-medium max-lg:hidden">
            <a href="#features" className="hover:underline">
              {t("Features")}
            </a>
            <a href="#pricing" className="hover:underline">
              {t("Pricing")}
            </a>
          </nav>
          <LanguageToggle />
          <Button variant="outline" asChild>
            <Link href={LOGIN_HREF}>{t("Log in")}</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="bg-primary text-primary-foreground">
          <div className={cn(wide, "grid grid-cols-[1.1fr_1fr] items-end gap-10 pt-16 lg:pt-20")}>
            <div className="self-center pb-16 lg:pb-20">
              <h1 className="text-4xl leading-tight font-extrabold text-balance lg:text-6xl lg:leading-[1.08]">
                {t("Every cylinder, every rupee, accounted for.")}
              </h1>
              <p className="mt-5 max-w-xl text-lg">
                {t(
                  "CylinderKhata runs your LPG agency from one phone: orders, delivery agents, godown stock and udhar.",
                )}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button
                  size="lg"
                  className="bg-sidebar text-sidebar-foreground hover:bg-sidebar-accent"
                  onClick={onRequestDemo}
                >
                  {t("Request a demo")}
                </Button>
                <Button size="lg" className="bg-white text-[#111318] hover:bg-white/90" asChild>
                  <a href="#features">{t("See the features")}</a>
                </Button>
              </div>
            </div>
            <div className="flex items-end justify-center gap-[2%]">
              <Cylinder size="14.2" className="w-1/4 max-w-32" />
              <Cylinder size="19" className="w-1/4 max-w-36" />
              <Cylinder size="47.5" className="w-1/4 max-w-40" />
              <Cylinder size="5" className="w-1/4 max-w-28" />
            </div>
          </div>
        </section>

        <section id="features" className={cn(wide, "scroll-mt-16 py-16 lg:py-20")}>
          <h2 className="text-3xl font-bold text-balance lg:text-4xl">{t("From first call to settled khata")}</h2>
          <div className="mt-8 grid grid-cols-2 gap-8 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <span className="inline-flex rounded-lg bg-accent p-2.5 text-accent-foreground">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-lg font-semibold">{t(title)}</h3>
                <p className="mt-1 text-muted-foreground">{t(text)}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" className="scroll-mt-16 bg-muted">
          <div className={cn(wide, "py-16 lg:py-20")}>
            <h2 className="text-3xl font-bold text-balance lg:text-4xl">{t("Start small, add what you need")}</h2>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {toOfferCards(t, offers).map((offer) => (
                <div key={offer.name} className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
                  <div>
                    <h3 className="text-lg font-semibold">{offer.name}</h3>
                    <p className="mt-1 font-semibold">{offer.price}</p>
                    {offer.note && <p className="mt-0.5 text-sm text-muted-foreground">{offer.note}</p>}
                  </div>
                  <ul className="flex-1 space-y-2">
                    {offer.points.map((point) => (
                      <li key={point.text} className="flex gap-2">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-good" />
                        <span>
                          {point.text}
                          {point.detail && (
                            <span className="block text-sm text-muted-foreground">{point.detail}</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button size="lg" onClick={onRequestDemo}>
                    {t("Request a demo")}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-sidebar text-sidebar-foreground">
        <div className={cn(wide, "flex flex-wrap items-center justify-between gap-6 py-14")}>
          <h2 className="max-w-lg text-3xl font-bold text-balance">
            {t("See it with your own cylinder sizes and prices")}
          </h2>
          <Button size="lg" onClick={onRequestDemo}>
            {t("Request a demo")}
          </Button>
        </div>
        <LegalLinks className="border-t border-sidebar-border py-4 text-sidebar-foreground/80" />
      </footer>
    </div>
  );
}
