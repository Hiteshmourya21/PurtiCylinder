"use client";

import { ChevronRight, CirclePlay } from "lucide-react";
import { HowToUse } from "@/components/HowToUse";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Tutorial } from "@/constant/tutorials";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** Every tutorial of one role, for the account page. */
export function TutorialList({ tutorials }: { tutorials: Tutorial[] }) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("How to use")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {tutorials.map((tutorial) => (
            <li key={tutorial.video}>
              <HowToUse
                tutorial={tutorial}
                trigger={
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center gap-3 text-left text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <CirclePlay className="h-5 w-5 shrink-0 text-link" />
                    <span className="flex-1">{t(tutorial.title)}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                }
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
