"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import Link from "next/link";
import { Pause, Play } from "lucide-react";
import { Brand } from "@/components/Brand";
import { LegalLinks } from "@/components/LegalLinks";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { LanguageToggle } from "@/module/shell/component/LanguageToggle";
import { LOGIN_HREF } from "../constant/landing";
import { INTRO_SLIDES } from "./introSlides";

const SLIDE_MS = 4500;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function watchReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// First screen of the app. Only the slides move; the language button, dots and
// the two actions stay put, and the page itself never scrolls.
export function AppIntro({
  className,
  paused,
  onRequestDemo,
}: {
  className?: string;
  paused: boolean;
  onRequestDemo: () => void;
}) {
  const { t } = useTranslation();
  const trackRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  // null until the visitor decides; then their choice wins over the default.
  const [choice, setChoice] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(
    watchReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
  const playing = choice ?? !reducedMotion;

  function goTo(index: number) {
    const track = trackRef.current;
    track?.scrollTo({ left: index * track.clientWidth, behavior: reducedMotion ? "instant" : "smooth" });
  }

  useEffect(() => {
    if (!playing || paused) return;
    const timer = setInterval(() => {
      const track = trackRef.current;
      if (!track?.clientWidth || document.hidden) return;
      const next = (Math.round(track.scrollLeft / track.clientWidth) + 1) % INTRO_SLIDES.length;
      track.scrollTo({ left: next * track.clientWidth, behavior: reducedMotion ? "instant" : "smooth" });
    }, SLIDE_MS);
    return () => clearInterval(timer);
    // `current` restarts the wait, so a slide always gets its full time.
  }, [playing, paused, reducedMotion, current]);

  function handleScroll() {
    const track = trackRef.current;
    if (track?.clientWidth) setCurrent(Math.round(track.scrollLeft / track.clientWidth));
  }

  function handleKeyDown(event: KeyboardEvent) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    setChoice(false);
    goTo(Math.max(0, Math.min(INTRO_SLIDES.length - 1, current + step)));
  }

  return (
    <main className={cn("flex h-dvh flex-col overflow-hidden bg-sidebar text-sidebar-foreground", className)}>
      <header className="dark flex shrink-0 items-center justify-between gap-3 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-foreground">
        <Brand name="CylinderKhata" />
        <LanguageToggle />
      </header>

      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={t("What CylinderKhata does")}
        tabIndex={0}
        onScroll={handleScroll}
        onPointerDown={() => setChoice(false)}
        onKeyDown={handleKeyDown}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {INTRO_SLIDES.map((slide, index) => {
          const enter = cn(
            "transition duration-500 ease-out motion-reduce:transition-none",
            index !== current && "motion-safe:translate-x-16 motion-safe:opacity-0",
          );
          return (
            <section
              key={slide.title}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} / ${INTRO_SLIDES.length}`}
              className={cn(
                "flex h-full w-full shrink-0 snap-start snap-always flex-col gap-3.5 overflow-hidden px-5 pt-3 pb-5 short:flex-row short:items-center short:gap-6",
                slide.highlight && "bg-primary text-primary-foreground",
              )}
            >
              <div
                aria-hidden
                className={cn(
                  "flex min-h-0 flex-1 items-center justify-center short:h-full short:flex-1 short:basis-0",
                  enter,
                )}
              >
                {slide.picture(t)}
              </div>
              <div className={cn("short:flex-1 short:basis-0", enter)}>
                <h2 className="text-[clamp(1.6rem,8vw,2.25rem)] leading-tight font-extrabold text-balance short:text-xl">
                  {t(slide.title)}
                </h2>
                <p className="mt-2 text-base short:mt-1 short:text-sm">{t(slide.text)}</p>
              </div>
            </section>
          );
        })}
      </div>

      <div className="shrink-0 rounded-t-3xl bg-card px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] text-card-foreground short:flex short:items-center short:gap-4 short:rounded-none short:pt-2 short:pb-2">
        <div className="flex items-center justify-center">
          {INTRO_SLIDES.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              aria-label={t("Slide {{n}}", { n: index + 1 })}
              aria-current={index === current}
              onClick={() => {
                setChoice(false);
                goTo(index);
              }}
              className="grid h-11 min-w-8 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "h-2 rounded-full transition-[width] duration-300 motion-reduce:transition-none",
                  index === current ? "w-6 bg-primary" : "w-2 bg-input",
                )}
              />
            </button>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 text-muted-foreground"
            aria-label={playing ? t("Pause slides") : t("Play slides")}
            onClick={() => setChoice(!playing)}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 short:flex-1">
          <Button size="lg" variant="outline" className="w-full px-2" onClick={onRequestDemo}>
            {t("Request a demo")}
          </Button>
          <Button size="lg" className="w-full px-2" asChild>
            <Link href={LOGIN_HREF}>{t("Log in")}</Link>
          </Button>
        </div>
        <LegalLinks className="-mb-2 pt-1 text-xs short:hidden" />
      </div>
    </main>
  );
}
