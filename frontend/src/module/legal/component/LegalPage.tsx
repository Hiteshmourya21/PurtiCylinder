"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Brand } from "@/components/Brand";
import { LegalLinks } from "@/components/LegalLinks";
import { Button } from "@/components/ui/button";
import { LEGAL } from "@/constant/legal";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "@/module/shell/component/LanguageToggle";
import type { LegalBlock, LegalContent } from "../content/types";
import { LegalText } from "./LegalText";

function Block({ block, missing }: { block: LegalBlock; missing: string }) {
  const text = (value: string) => <LegalText text={value} missing={missing} />;
  if (typeof block === "string") return <p>{text(block)}</p>;
  if ("list" in block) {
    return (
      <ul className="list-disc space-y-1.5 pl-5">
        {block.list.map((item) => (
          <li key={item}>{text(item)}</li>
        ))}
      </ul>
    );
  }
  if ("steps" in block) {
    return (
      <ol className="list-decimal space-y-1.5 pl-5">
        {block.steps.map((item) => (
          <li key={item}>{text(item)}</li>
        ))}
      </ol>
    );
  }
  if ("rows" in block) {
    return (
      <dl className="divide-y rounded-xl border bg-card">
        {block.rows.map(([term, detail]) => (
          <div key={term} className="gap-4 p-3 sm:grid sm:grid-cols-[11rem_1fr]">
            <dt className="font-semibold">{text(term)}</dt>
            <dd className="text-muted-foreground">{text(detail)}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <ul className="space-y-2">
      {block.links.map(({ href, label }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex min-h-12 items-center justify-between gap-3 rounded-xl border bg-card px-4 font-medium hover:bg-accent"
          >
            {label} <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

// Open to everyone and rendered on the server, so Google Play and search
// engines can read it. Also opens inside the app, which has no back button of
// its own on the screen.
export function LegalPage({ content }: { content: LegalContent }) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const page = content[locale];
  const missing = t("to be added");
  const isDraft = Object.values(LEGAL).some((value) => !value);

  useEffect(() => {
    document.title = `${page.title} · CylinderKhata`;
  }, [page.title]);

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <div className="flex-1 bg-background">
      <header className="dark sticky top-0 z-30 bg-sidebar pt-[env(safe-area-inset-top)] text-foreground">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-2 sm:px-6">
          <Button variant="ghost" size="icon" className="size-11" onClick={goBack} aria-label={t("Go back")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Link href="/" className="mr-auto min-w-0">
            <Brand name="CylinderKhata" />
          </Link>
          <LanguageToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 leading-relaxed sm:px-6 sm:py-10">
        <div className="space-y-3">
          {isDraft && (
            <p className="rounded-xl border border-warn/30 bg-warn-bg p-3 text-sm text-warn">
              {t("Draft: the marked details are still to be filled in.")}
            </p>
          )}
          <h1 className="text-2xl font-bold text-balance sm:text-4xl">{page.title}</h1>
          <p className="text-sm text-muted-foreground">
            {t("In effect from")}: <LegalText text="{{effectiveDate}}" missing={missing} />
          </p>
          <p>
            <LegalText text={page.intro} missing={missing} />
          </p>
        </div>

        {page.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-lg font-bold sm:text-xl">{section.heading}</h2>
            {section.blocks.map((block, index) => (
              <Block key={index} block={block} missing={missing} />
            ))}
          </section>
        ))}
      </main>

      <footer className="border-t py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <LegalLinks />
      </footer>
    </div>
  );
}
