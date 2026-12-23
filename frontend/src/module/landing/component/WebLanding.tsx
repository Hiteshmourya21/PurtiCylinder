"use client";

import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { Brand } from "@/components/Brand";
import { LegalLinks } from "@/components/LegalLinks";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Button } from "@/components/ui/button";
import { SUPPORT_WHATSAPP } from "@/constant/legal";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "@/module/shell/component/LanguageToggle";
import { LOGIN_HREF, PEOPLE, QUESTIONS, TOOLS } from "../constant/landing";
import type { PublicOffers } from "../util/offers";
import { Cylinder } from "./Cylinder";
import { ORDER_STORY } from "./orderStory";
import { PhonePreview } from "./PhonePreview";
import { Pricing } from "./Pricing";
import { StockPicture } from "./StockPicture";

const wide = "mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8";
const section = cn(wide, "scroll-mt-16 py-14 lg:py-20");
const heading = "text-[1.75rem] leading-tight font-bold text-balance lg:text-4xl";
const lead = "mt-3 max-w-2xl text-lg text-muted-foreground";

const SECTIONS = [
  { href: "#how", label: "How it works" },
  { href: "#tools", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#questions", label: "Questions" },
];

/** The public site, one page for phones and desktops. */
export function WebLanding({ offers, onRequestDemo }: { offers: PublicOffers; onRequestDemo: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="bg-card pb-[calc(4.75rem+env(safe-area-inset-bottom))] text-card-foreground md:pb-0">
      <header className="dark sticky top-0 z-30 border-b border-sidebar-border bg-sidebar text-foreground">
        <div className={cn(wide, "flex h-14 items-center gap-6 md:h-16")}>
          <div className="mr-auto min-w-0">
            <Brand name="CylinderKhata" />
          </div>
          <nav aria-label={t("On this page")} className="flex gap-6 text-sm font-medium max-lg:hidden">
            {SECTIONS.map(({ href, label }) => (
              <a key={href} href={href} className="py-3 hover:underline">
                {t(label)}
              </a>
            ))}
          </nav>
          <LanguageToggle />
          <Button variant="outline" className="max-md:hidden" asChild>
            <Link href={LOGIN_HREF}>{t("Log in")}</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="overflow-hidden bg-primary text-primary-foreground">
          <div className={cn(wide, "grid items-end gap-8 pt-10 md:grid-cols-[1.1fr_1fr] lg:pt-14")}>
            <div className="self-center md:pb-14">
              <h1 className="text-[2.5rem] leading-[1.08] font-extrabold text-balance lg:text-6xl">
                {t("Every cylinder, every rupee, accounted for.")}
              </h1>
              <p className="mt-4 max-w-xl text-lg lg:mt-5">
                {t("CylinderKhata runs your LPG agency from one phone: orders, delivery agents, godown stock and udhar.")}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button
                  size="lg"
                  className="bg-sidebar text-sidebar-foreground hover:bg-sidebar-accent max-md:hidden"
                  onClick={onRequestDemo}
                >
                  {t("Request a demo")}
                </Button>
                <Button size="lg" className="bg-white text-[#111318] hover:bg-white/90" asChild>
                  <a href="#how">{t("See how it works")}</a>
                </Button>
              </div>
            </div>
            <div className="flex items-end justify-center">
              <Cylinder size="14.2" className="-mr-5 w-1/4 max-w-32 shrink-0 lg:-mr-7" />
              <PhonePreview t={t} className="z-10 h-[23rem] shrink-0 overflow-hidden lg:h-[27rem]" />
              <Cylinder size="47.5" className="-ml-4 w-1/4 max-w-36 shrink-0 lg:-ml-6" />
            </div>
          </div>
        </section>

        <section id="how" className={section}>
          <h2 className={heading}>{t("From first call to settled khata")}</h2>
          <p className={lead}>{t("Follow one order through the day.")}</p>
          {/* A line through the steps: down the side on a phone, across on a desktop. */}
          <ol className="mt-9 grid gap-9 max-lg:border-l-2 max-lg:border-primary/30 max-lg:pl-6 lg:grid-cols-5 lg:gap-5 lg:border-t-2 lg:border-primary/30 lg:pt-7">
            {ORDER_STORY.map(({ title, text, picture }) => (
              <li
                key={title}
                className="relative flex flex-col lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-0 before:absolute before:size-3.5 before:rounded-full before:bg-primary max-lg:before:top-1.5 max-lg:before:-left-[calc(1.5rem+8px)] sm:max-lg:grid sm:max-lg:grid-cols-2 sm:max-lg:items-center sm:max-lg:gap-6 lg:before:-top-[calc(1.75rem+8px)] lg:before:left-0"
              >
                <div>
                  <h3 className="text-lg font-semibold">{t(title)}</h3>
                  <p className="mt-1 text-muted-foreground">{t(text)}</p>
                </div>
                <div aria-hidden className="mt-3 max-w-sm sm:max-lg:mt-0 lg:mt-4">
                  {picture(t)}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-muted-foreground">{t("Names and amounts on this page are examples.")}</p>
        </section>

        <section className="bg-sidebar text-sidebar-foreground">
          <div className={cn(section, "grid items-center gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16")}>
            <div>
              <h2 className={cn(heading, "text-white")}>{t("Know how many are full, empty or out")}</h2>
              <p className="mt-3 max-w-2xl text-lg">
                {t("Every size in every godown and on every truck. Each loading, delivery and return changes the count, so a missing cylinder shows.")}
              </p>
            </div>
            <StockPicture t={t} />
          </div>
        </section>

        <section id="tools" className={section}>
          <h2 className={heading}>{t("The rest of the office work, done too")}</h2>
          <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-10">
            {TOOLS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4 sm:block">
                <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
                <div className="sm:mt-3">
                  <h3 className="text-lg leading-snug font-semibold">{t(title)}</h3>
                  <p className="mt-1 text-muted-foreground">{t(text)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-accent">
          <div className={section}>
            <h2 className={heading}>{t("One app, three people")}</h2>
            <p className={lead}>{t("Each has their own login and sees only what they need.")}</p>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {PEOPLE.map(({ title, points }) => (
                <div key={title}>
                  <h3 className="border-b-2 border-primary pb-3 text-xl font-semibold">{t(title)}</h3>
                  <ul className="mt-4 space-y-3">
                    {points.map((point) => (
                      <li key={point} className="flex gap-2.5">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-good" /> <span>{t(point)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className={section}>
          <h2 className={heading}>{t("Start small, add what you need")}</h2>
          <Pricing offers={offers} onRequestDemo={onRequestDemo} />
        </section>

        <section id="questions" className="scroll-mt-14 bg-muted">
          <div className={cn(section, "grid gap-8 lg:grid-cols-[1fr_1.8fr] lg:gap-16")}>
            <h2 className={heading}>{t("Questions agency owners ask")}</h2>
            <div className="divide-y border-y">
              {QUESTIONS.map(({ question, answer }) => (
                <details key={question} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-medium [&::-webkit-details-marker]:hidden">
                    {t(question)}
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <p className="max-w-2xl pb-5 text-muted-foreground">{t(answer)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Phones: both actions stay in reach of the thumb, as in the app. */}
        <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-2.5 border-t bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
          <Button size="lg" variant="outline" className="w-full px-2" asChild>
            <Link href={LOGIN_HREF}>{t("Log in")}</Link>
          </Button>
          <Button size="lg" className="w-full px-2" onClick={onRequestDemo}>
            {t("Request a demo")}
          </Button>
        </div>
      </main>

      <footer className="bg-sidebar text-sidebar-foreground">
        <div className={cn(wide, "flex flex-wrap items-center justify-between gap-6 py-14")}>
          <div className="max-w-lg">
            <h2 className={cn(heading, "text-white")}>{t("See it with your own cylinder sizes and prices")}</h2>
            <p className="mt-3 text-lg">{t("We call you, and show it on your phone.")}</p>
          </div>
          <div className="dark flex flex-wrap gap-3 text-foreground">
            <Button size="lg" onClick={onRequestDemo}>
              {t("Request a demo")}
            </Button>
            <WhatsAppButton
              phone={SUPPORT_WHATSAPP}
              message={t("Hello, I would like to see CylinderKhata for my gas agency.")}
            />
          </div>
        </div>
        <LegalLinks className="border-t border-sidebar-border py-4 text-sidebar-foreground/80" />
      </footer>
    </div>
  );
}
