"use client";

import { Phone, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GAS_EMERGENCY_NUMBER } from "@/constant/cylinderProblem";
import { useTranslation } from "@/hooks/utilities/useTranslation";

const STEPS = [
  "Close the regulator and the valve.",
  "Put out every flame. Do not touch any electric switch.",
  "Open the doors and windows.",
  "Take everybody outside and call from there.",
];

/** Comes before the form: a report in the app does not stop a leak. */
export function LeakSafety() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4">
      <p className="flex items-center gap-2 text-lg font-bold text-destructive">
        <TriangleAlert className="h-5 w-5 shrink-0" /> {t("Do this first")}
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-base">
        {STEPS.map((step) => (
          <li key={step}>{t(step)}</li>
        ))}
      </ol>
      <Button asChild className="h-12 w-full bg-destructive text-base text-white hover:bg-destructive/90">
        <a href={`tel:${GAS_EMERGENCY_NUMBER}`}>
          <Phone className="mr-1 h-5 w-5" /> {t("Call {{number}}, gas emergency", { number: GAS_EMERGENCY_NUMBER })}
        </a>
      </Button>
    </div>
  );
}
