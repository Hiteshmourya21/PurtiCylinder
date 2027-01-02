"use client";

import { useState, type ReactNode } from "react";
import { CirclePlay } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { tutorialVideoUrl, type Tutorial } from "@/constant/tutorials";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** Opens a short video with the same steps in words. Nothing is loaded before it is opened. */
export function HowToUse({ tutorial, trigger }: { tutorial: Tutorial; trigger?: ReactNode }) {
  const { t, locale } = useTranslation();

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="sm" className="shrink-0 text-link">
            <CirclePlay className="h-4 w-4" /> {t("How to use")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(tutorial.title)}</DialogTitle>
          <DialogDescription className="sr-only">{t("How to use")}</DialogDescription>
        </DialogHeader>
        <TutorialVideo src={tutorialVideoUrl(tutorial.video, locale)} />
        <ol className="space-y-2.5">
          {tutorial.steps.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground"
              >
                {index + 1}
              </span>
              <span className="pt-0.5">{t(step)}</span>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}

function TutorialVideo({ src }: { src: string }) {
  const { t } = useTranslation();
  const [hasFailed, setHasFailed] = useState(false);

  if (hasFailed) {
    return (
      <p role="status" className="rounded-lg bg-muted p-3 text-muted-foreground">
        {t("The video could not be loaded. Follow these steps.")}
      </p>
    );
  }
  return (
    // No sound, so it may start by itself. The browser's own controls have full screen.
    <video
      src={src}
      controls
      autoPlay
      muted
      playsInline
      className="aspect-1/2 max-h-[52dvh] w-full rounded-lg bg-black"
      onError={() => setHasFailed(true)}
    />
  );
}
