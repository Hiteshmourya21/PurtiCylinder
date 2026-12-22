"use client";

import { Star } from "lucide-react";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";

export const STAR_COUNT = 5;

export function Stars({ value, className }: { value: number; className?: string }) {
  const { t } = useTranslation();
  return (
    <span role="img" aria-label={t("{{stars}} out of 5 stars", { stars: value })} className="inline-flex gap-0.5">
      {Array.from({ length: STAR_COUNT }, (_, i) => (
        <Star
          key={i}
          className={cn("h-4 w-4", i < Math.round(value) ? "fill-primary text-primary" : "text-muted-foreground", className)}
        />
      ))}
    </span>
  );
}
